-- REPULSE initial schema
-- Run via `pnpm db:push` (Supabase CLI) or paste into the Supabase SQL editor.

-- =====================================================================
-- Tables
-- =====================================================================

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text not null default 'Member',
  avatar_url    text,
  fitness_goal  text,
  timezone      text not null default 'Asia/Kolkata',
  is_admin      boolean not null default false,
  created_at    timestamptz not null default now()
);

create table public.squads (
  id                     uuid primary key default gen_random_uuid(),
  name                   text not null check (char_length(name) between 2 and 40),
  created_by             uuid not null references public.profiles (id),
  weekly_workout_target  int  not null default 4 check (weekly_workout_target between 1 and 7),
  invite_code            text not null unique default encode(extensions.gen_random_bytes(6), 'hex'),
  invite_active          boolean not null default true,
  created_at             timestamptz not null default now()
);

create table public.squad_members (
  squad_id   uuid not null references public.squads (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       text not null default 'member' check (role in ('admin', 'member')),
  joined_at  timestamptz not null default now(),
  primary key (squad_id, user_id)
);
create index squad_members_user_idx on public.squad_members (user_id);

create table public.workout_checkins (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  photo_path    text not null,           -- path inside the `checkin-photos` bucket
  caption       text,
  category      text,
  gym_name      text,
  duration_min  int check (duration_min is null or duration_min between 1 and 600),
  local_date    date not null,           -- the user's local calendar day (drives streaks)
  created_at    timestamptz not null default now()
);
create index workout_checkins_user_date_idx on public.workout_checkins (user_id, local_date desc);

create table public.checkin_reactions (
  checkin_id  uuid not null references public.workout_checkins (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  emoji       text not null check (char_length(emoji) <= 8),
  created_at  timestamptz not null default now(),
  primary key (checkin_id, user_id, emoji)
);

create table public.step_logs (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  log_date    date not null,
  steps       int  not null check (steps between 0 and 200000),
  source      text not null default 'manual'
              check (source in ('manual', 'shortcut', 'healthkit', 'health_connect')),
  updated_at  timestamptz not null default now(),
  primary key (user_id, log_date)
);

create table public.messages (
  id          uuid primary key default gen_random_uuid(),
  squad_id    uuid not null references public.squads (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  reply_to    uuid references public.messages (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index messages_squad_created_idx on public.messages (squad_id, created_at desc);

create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

-- Tokens used by the iPhone Shortcut to push steps (we store only a hash).
create table public.sync_tokens (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  token_hash  text not null,
  created_at  timestamptz not null default now()
);

-- =====================================================================
-- Helper functions (security definer so RLS policies can call them safely)
-- =====================================================================

create or replace function public.is_squad_member(p_squad uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.squad_members
    where squad_id = p_squad and user_id = auth.uid()
  );
$$;

create or replace function public.is_squad_admin(p_squad uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.squad_members
    where squad_id = p_squad and user_id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.shares_squad_with(p_user uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select p_user = auth.uid() or exists (
    select 1
    from public.squad_members a
    join public.squad_members b on a.squad_id = b.squad_id
    where a.user_id = auth.uid() and b.user_id = p_user
  );
$$;

create or replace function public.is_platform_admin()
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- =====================================================================
-- Triggers
-- =====================================================================

-- Create a profile for every new auth user. The very first user becomes the platform admin.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, is_admin)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1), 'Member'),
    not exists (select 1 from public.profiles)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Creator of a squad automatically becomes its admin member.
create or replace function public.handle_new_squad()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.squad_members (squad_id, user_id, role)
  values (new.id, new.created_by, 'admin');
  return new;
end;
$$;

create trigger on_squad_created
  after insert on public.squads
  for each row execute function public.handle_new_squad();

-- =====================================================================
-- RPCs called from the app
-- =====================================================================

-- Join a squad through its invite code (anyone with an active link can join).
create or replace function public.join_squad_by_code(p_code text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_squad uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select id into v_squad from public.squads
  where invite_code = p_code and invite_active;

  if v_squad is null then
    raise exception 'Invite link is invalid or has been disabled';
  end if;

  insert into public.squad_members (squad_id, user_id)
  values (v_squad, auth.uid())
  on conflict do nothing;

  return v_squad;
end;
$$;

-- Generate a fresh invite code (invalidates the old link) and re-enable invites.
create or replace function public.regenerate_invite(p_squad uuid)
returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_code text := encode(extensions.gen_random_bytes(6), 'hex');
begin
  if not public.is_squad_admin(p_squad) then
    raise exception 'Only squad admins can do this';
  end if;
  update public.squads set invite_code = v_code, invite_active = true where id = p_squad;
  return v_code;
end;
$$;

-- Create (or rotate) the personal token used by the iPhone Shortcut. Returns the plain token ONCE.
create or replace function public.create_sync_token()
returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  insert into public.sync_tokens (user_id, token_hash)
  values (auth.uid(), encode(extensions.digest(v_token, 'sha256'), 'hex'))
  on conflict (user_id) do update set token_hash = excluded.token_hash, created_at = now();
  return v_token;
end;
$$;

-- Current consecutive-day workout streak for a user (today or yesterday must have a check-in).
create or replace function public.current_streak(p_user uuid, p_timezone text default 'Asia/Kolkata')
returns int
language sql stable security definer set search_path = public as $$
  with days as (
    select distinct local_date as d
    from public.workout_checkins
    where user_id = p_user and public.shares_squad_with(p_user)
  ),
  numbered as (
    select d, d + (row_number() over (order by d desc))::int as grp from days
  ),
  newest as (
    select grp, d from numbered order by d desc limit 1
  )
  select coalesce((
    select count(*)::int from numbered
    where grp = (select grp from newest)
      and (select d from newest) >= ((now() at time zone p_timezone)::date - 1)
  ), 0);
$$;

-- Consecutive days on which at least one squad member checked in.
create or replace function public.squad_streak(p_squad uuid, p_timezone text default 'Asia/Kolkata')
returns int
language sql stable security definer set search_path = public as $$
  with days as (
    select distinct c.local_date as d
    from public.workout_checkins c
    join public.squad_members m on m.user_id = c.user_id and m.squad_id = p_squad
    where public.is_squad_member(p_squad)
  ),
  numbered as (
    select d, d + (row_number() over (order by d desc))::int as grp from days
  ),
  newest as (
    select grp, d from numbered order by d desc limit 1
  )
  select coalesce((
    select count(*)::int from numbered
    where grp = (select grp from newest)
      and (select d from newest) >= ((now() at time zone p_timezone)::date - 1)
  ), 0);
$$;

-- Leaderboard for a squad between two dates (inclusive).
create or replace function public.squad_leaderboard(p_squad uuid, p_from date, p_to date)
returns table (
  user_id       uuid,
  display_name  text,
  avatar_url    text,
  total_steps   bigint,
  workouts      bigint
)
language sql stable security definer set search_path = public as $$
  select
    p.id,
    p.display_name,
    p.avatar_url,
    coalesce((select sum(s.steps) from public.step_logs s
              where s.user_id = p.id and s.log_date between p_from and p_to), 0)::bigint,
    coalesce((select count(distinct c.local_date) from public.workout_checkins c
              where c.user_id = p.id and c.local_date between p_from and p_to), 0)::bigint
  from public.squad_members m
  join public.profiles p on p.id = m.user_id
  where m.squad_id = p_squad and public.is_squad_member(p_squad)
  order by 4 desc, 5 desc;
$$;

-- =====================================================================
-- Row Level Security
-- =====================================================================

alter table public.profiles           enable row level security;
alter table public.squads             enable row level security;
alter table public.squad_members      enable row level security;
alter table public.workout_checkins   enable row level security;
alter table public.checkin_reactions  enable row level security;
alter table public.step_logs          enable row level security;
alter table public.messages           enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.sync_tokens        enable row level security;

-- profiles: see yourself and squadmates; edit only yourself.
create policy "profiles: read self or squadmates" on public.profiles
  for select using (public.shares_squad_with(id));
create policy "profiles: update self" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid() and is_admin = (select is_admin from public.profiles where id = auth.uid()));

-- squads: members can read; only platform admins create; squad admins update/delete.
create policy "squads: members read" on public.squads
  for select using (public.is_squad_member(id));
create policy "squads: platform admin creates" on public.squads
  for insert with check (public.is_platform_admin() and created_by = auth.uid());
create policy "squads: squad admin updates" on public.squads
  for update using (public.is_squad_admin(id)) with check (public.is_squad_admin(id));
create policy "squads: squad admin deletes" on public.squads
  for delete using (public.is_squad_admin(id));

-- squad_members: members see the roster; you can leave; admins can remove others. Joining goes through join_squad_by_code().
create policy "squad_members: members read" on public.squad_members
  for select using (public.is_squad_member(squad_id));
create policy "squad_members: leave or admin removes" on public.squad_members
  for delete using (user_id = auth.uid() or public.is_squad_admin(squad_id));

-- workout_checkins: visible to squadmates; you manage your own.
create policy "checkins: squadmates read" on public.workout_checkins
  for select using (public.shares_squad_with(user_id));
create policy "checkins: insert own" on public.workout_checkins
  for insert with check (user_id = auth.uid());
create policy "checkins: delete own" on public.workout_checkins
  for delete using (user_id = auth.uid());

-- reactions
create policy "reactions: squadmates read" on public.checkin_reactions
  for select using (exists (
    select 1 from public.workout_checkins c
    where c.id = checkin_id and public.shares_squad_with(c.user_id)
  ));
create policy "reactions: insert own" on public.checkin_reactions
  for insert with check (user_id = auth.uid() and exists (
    select 1 from public.workout_checkins c
    where c.id = checkin_id and public.shares_squad_with(c.user_id)
  ));
create policy "reactions: delete own" on public.checkin_reactions
  for delete using (user_id = auth.uid());

-- step_logs
create policy "steps: squadmates read" on public.step_logs
  for select using (public.shares_squad_with(user_id));
create policy "steps: upsert own" on public.step_logs
  for insert with check (user_id = auth.uid());
create policy "steps: update own" on public.step_logs
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- messages
create policy "messages: members read" on public.messages
  for select using (public.is_squad_member(squad_id));
create policy "messages: members send" on public.messages
  for insert with check (user_id = auth.uid() and public.is_squad_member(squad_id));
create policy "messages: delete own" on public.messages
  for delete using (user_id = auth.uid());

-- push_subscriptions: only the owner
create policy "push: own rows" on public.push_subscriptions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- sync_tokens: no client access at all (managed by the edge function with the service role)

-- =====================================================================
-- Storage: private bucket for workout photos, files stored as {user_id}/{file}
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('checkin-photos', 'checkin-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "photos: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'checkin-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "photos: squadmates read" on storage.objects
  for select to authenticated
  using (bucket_id = 'checkin-photos' and public.shares_squad_with(((storage.foldername(name))[1])::uuid));

create policy "photos: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'checkin-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- =====================================================================
-- Realtime (squad chat + live feed)
-- =====================================================================

alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.workout_checkins;

-- =====================================================================
-- API grants (needed when "Grant API access to new tables automatically" is off).
-- Row Level Security above still decides which rows each user can touch.
-- =====================================================================

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;
-- sync_tokens is managed only by the create_sync_token() RPC / edge function.
revoke all on public.sync_tokens from anon, authenticated;

grant execute on all functions in schema public to authenticated;
revoke execute on function public.handle_new_user() from anon, authenticated;
revoke execute on function public.handle_new_squad() from anon, authenticated;
