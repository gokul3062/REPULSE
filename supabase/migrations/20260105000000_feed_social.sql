-- REPULSE migration 5: feed social layer – reactions, comments (+ likes), reports, paginated feed with counts.
-- Visibility rule everywhere: you can see / interact with a workout's social content iff you share a squad
-- with the workout's owner and the workout is not soft-deleted.

begin;

-- =====================================================================
-- Helpers
-- =====================================================================

-- Can the current user see this workout? (owner shares a squad with me, not soft-deleted)
create or replace function public.can_see_checkin(p_checkin uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.workout_checkins c
    where c.id = p_checkin and c.deleted_at is null and public.shares_squad_with(c.user_id)
  );
$$;

-- =====================================================================
-- Reactions (table exists since migration 1). Re-state the policies against the helper so soft-deleted
-- workouts are excluded explicitly, and scope them to signed-in users.
-- =====================================================================
drop policy if exists "reactions: squadmates read" on public.checkin_reactions;
drop policy if exists "reactions: insert own" on public.checkin_reactions;
drop policy if exists "reactions: delete own" on public.checkin_reactions;

create policy "reactions: squadmates read" on public.checkin_reactions
  for select to authenticated using (public.can_see_checkin(checkin_id));
create policy "reactions: squadmates add own" on public.checkin_reactions
  for insert to authenticated with check (user_id = auth.uid() and public.can_see_checkin(checkin_id));
create policy "reactions: delete own" on public.checkin_reactions
  for delete to authenticated using (user_id = auth.uid());

-- No updates: a reaction is added or removed, never rewritten.
revoke all on public.checkin_reactions from anon, authenticated;
grant select, delete on public.checkin_reactions to authenticated;
grant insert (checkin_id, user_id, emoji) on public.checkin_reactions to authenticated;

-- =====================================================================
-- Comments
-- =====================================================================
create table public.checkin_comments (
  id          uuid primary key default gen_random_uuid(),
  checkin_id  uuid not null references public.workout_checkins (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(btrim(body)) between 1 and 500),
  created_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index checkin_comments_checkin_idx on public.checkin_comments (checkin_id, created_at);

alter table public.checkin_comments enable row level security;

create policy "comments: squadmates read" on public.checkin_comments
  for select to authenticated using (deleted_at is null and public.can_see_checkin(checkin_id));
create policy "comments: squadmates post own" on public.checkin_comments
  for insert to authenticated with check (user_id = auth.uid() and deleted_at is null and public.can_see_checkin(checkin_id));
-- No UPDATE / DELETE policies: removal goes through delete_comment() (soft delete).

revoke all on public.checkin_comments from anon, authenticated;
grant select on public.checkin_comments to authenticated;
grant insert (checkin_id, user_id, body) on public.checkin_comments to authenticated;

-- Soft delete. A direct UPDATE would fail RLS (the deleted row no longer passes the SELECT policy), so this
-- is a security-definer RPC. Allowed for the comment author and for the owner of the workout.
create or replace function public.delete_comment(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  update public.checkin_comments cm set deleted_at = now()
  where cm.id = p_id
    and cm.deleted_at is null
    and (
      cm.user_id = auth.uid()
      or exists (select 1 from public.workout_checkins c where c.id = cm.checkin_id and c.user_id = auth.uid())
    );
  if not found then
    raise exception 'Comment not found';
  end if;
end;
$$;

create or replace function public.can_see_comment(p_comment uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.checkin_comments cm
    where cm.id = p_comment and cm.deleted_at is null and public.can_see_checkin(cm.checkin_id)
  );
$$;

-- =====================================================================
-- Comment likes
-- =====================================================================
create table public.comment_likes (
  comment_id  uuid not null references public.checkin_comments (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (comment_id, user_id)
);

alter table public.comment_likes enable row level security;

create policy "comment_likes: squadmates read" on public.comment_likes
  for select to authenticated using (public.can_see_comment(comment_id));
create policy "comment_likes: like as self" on public.comment_likes
  for insert to authenticated with check (user_id = auth.uid() and public.can_see_comment(comment_id));
create policy "comment_likes: unlike own" on public.comment_likes
  for delete to authenticated using (user_id = auth.uid());

revoke all on public.comment_likes from anon, authenticated;
grant select, delete on public.comment_likes to authenticated;
grant insert (comment_id, user_id) on public.comment_likes to authenticated;

-- =====================================================================
-- Reports (moderation queue). Members file their own; only platform admins read / resolve.
-- =====================================================================
create table public.reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid not null references public.profiles (id) on delete cascade,
  target_type  text not null check (target_type in ('workout', 'comment', 'message', 'user')),
  target_id    uuid not null,
  reason       text not null check (char_length(btrim(reason)) between 1 and 500),
  status       text not null default 'open' check (status in ('open', 'resolved')),
  created_at   timestamptz not null default now(),
  resolved_by  uuid references public.profiles (id) on delete set null,
  resolved_at  timestamptz
);
create index reports_status_created_idx on public.reports (status, created_at desc);

alter table public.reports enable row level security;

create policy "reports: file own" on public.reports
  for insert to authenticated with check (reporter_id = auth.uid() and status = 'open' and resolved_by is null and resolved_at is null);
create policy "reports: platform admins read" on public.reports
  for select to authenticated using (public.is_platform_admin());
create policy "reports: platform admins resolve" on public.reports
  for update to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());

revoke all on public.reports from anon, authenticated;
grant select on public.reports to authenticated;
grant insert (reporter_id, target_type, target_id, reason) on public.reports to authenticated;
grant update (status, resolved_by, resolved_at) on public.reports to authenticated;

-- =====================================================================
-- Exercise names for workout detail. Custom exercises are private (the picker lists only built-in + own),
-- so expose just the name of an exercise used in a workout row the caller can already see.
-- PostgREST computed column: select workout_exercises(exercise_name, …).
-- =====================================================================
create or replace function public.exercise_name(we public.workout_exercises)
returns text
language sql stable security definer set search_path = public as $$
  select e.name
  from public.workout_exercises w
  join public.exercises e on e.id = w.exercise_id
  where w.id = we.id and w.exercise_id = we.exercise_id and public.can_see_checkin(w.checkin_id);
$$;

-- =====================================================================
-- Feed page: cursor pagination on (created_at, id) with social counts. SECURITY INVOKER, so the
-- workout_checkins / reactions / comments RLS policies decide what each caller sees.
-- p_squad narrows the feed to members of one squad (caller must be a member).
-- =====================================================================
create or replace function public.feed_page(
  p_before     timestamptz default null,
  p_before_id  uuid default null,
  p_limit      int default 15,
  p_squad      uuid default null
)
returns table (
  id               uuid,
  user_id          uuid,
  photo_path       text,
  caption          text,
  category         text,
  gym_name         text,
  duration_min     int,
  calories_kcal    int,
  distance_km      numeric,
  total_volume_kg  numeric,
  total_sets       int,
  is_sample        boolean,
  local_date       date,
  created_at       timestamptz,
  display_name     text,
  avatar_url       text,
  reactions        jsonb,
  my_reactions     text[],
  comment_count    int
)
language sql stable security invoker set search_path = public as $$
  select
    c.id, c.user_id, c.photo_path, c.caption, c.category, c.gym_name, c.duration_min, c.calories_kcal,
    c.distance_km, c.total_volume_kg, c.total_sets, c.is_sample, c.local_date, c.created_at,
    coalesce(p.display_name, 'Member'),
    p.avatar_url,
    coalesce((
      select jsonb_agg(jsonb_build_object('emoji', r.emoji, 'count', r.n) order by r.n desc, r.first_at)
      from (
        select emoji, count(*)::int as n, min(created_at) as first_at
        from public.checkin_reactions where checkin_id = c.id group by emoji
      ) r
    ), '[]'::jsonb),
    coalesce((select array_agg(emoji order by created_at) from public.checkin_reactions where checkin_id = c.id and user_id = auth.uid()), '{}'),
    (select count(*)::int from public.checkin_comments cm where cm.checkin_id = c.id and cm.deleted_at is null)
  from public.workout_checkins c
  left join public.profiles p on p.id = c.user_id
  where c.deleted_at is null
    and (p_before is null or (c.created_at, c.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
    and (
      p_squad is null
      or (public.is_squad_member(p_squad)
          and exists (select 1 from public.squad_members m where m.squad_id = p_squad and m.user_id = c.user_id))
    )
  order by c.created_at desc, c.id desc
  limit least(greatest(coalesce(p_limit, 15), 1), 50);
$$;

create index if not exists workout_checkins_created_idx on public.workout_checkins (created_at desc, id desc);

-- =====================================================================
-- Function grants: signed-in users only.
-- =====================================================================
revoke execute on function public.can_see_checkin(uuid) from public, anon;
revoke execute on function public.can_see_comment(uuid) from public, anon;
revoke execute on function public.delete_comment(uuid) from public, anon;
revoke execute on function public.exercise_name(public.workout_exercises) from public, anon;
revoke execute on function public.feed_page(timestamptz, uuid, int, uuid) from public, anon;
grant  execute on function public.can_see_checkin(uuid) to authenticated;
grant  execute on function public.can_see_comment(uuid) to authenticated;
grant  execute on function public.delete_comment(uuid) to authenticated;
grant  execute on function public.exercise_name(public.workout_exercises) to authenticated;
grant  execute on function public.feed_page(timestamptz, uuid, int, uuid) to authenticated;

-- =====================================================================
-- Realtime: live comments on the workout detail screen. (checkin_reactions is deliberately NOT published:
-- Realtime does not apply RLS to DELETE events, and its primary key would leak who reacted to what.)
-- =====================================================================
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'checkin_comments') then
    alter publication supabase_realtime add table public.checkin_comments;
  end if;
end;
$$;

commit;
