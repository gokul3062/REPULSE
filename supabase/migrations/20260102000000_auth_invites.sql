-- REPULSE migration 2: invite-only registration, invitations, richer profiles & squads, platform settings.
-- Spec refs: §5A (auth rules), §5B (squad form), §5O (invitations). Run after 20260101000000_init.sql.

-- =====================================================================
-- Platform settings (singleton row)
-- =====================================================================
create table public.app_settings (
  id                    boolean primary key default true check (id),
  allow_multi_squad     boolean not null default true,   -- members may join more than one squad
  allow_gallery_upload  boolean not null default false,  -- workout photos from gallery (camera-only by default)
  updated_at            timestamptz not null default now()
);
insert into public.app_settings default values;

alter table public.app_settings enable row level security;
create policy "settings: signed-in read" on public.app_settings for select to authenticated using (true);
create policy "settings: founder updates" on public.app_settings
  for update using (public.is_platform_admin()) with check (public.is_platform_admin());
grant select, update on public.app_settings to authenticated;

-- =====================================================================
-- updated_at helper
-- =====================================================================
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- =====================================================================
-- Profiles: onboarding fields
-- =====================================================================
alter table public.profiles
  add column username                text unique check (username ~ '^[a-z0-9_]{3,20}$'),
  add column bio                     text check (char_length(bio) <= 160),
  add column phone                   text check (char_length(phone) <= 20),
  add column date_of_birth           date,
  add column units                   text not null default 'metric' check (units in ('metric', 'imperial')),
  add column share_health_with_squad boolean not null default true,
  add column status                  text not null default 'active' check (status in ('active', 'suspended')),
  add column onboarded_at            timestamptz,
  add column updated_at              timestamptz not null default now(),
  -- onboarding questionnaire
  add column activity_level          text check (activity_level in ('starting', 'occasional', 'regular', 'athlete')),
  add column experience_level        text check (experience_level in ('beginner', 'intermediate', 'advanced')),
  add column preferred_workouts      text[] not null default '{}',
  add column workout_days_per_week   int  not null default 4 check (workout_days_per_week between 1 and 7),
  add column preferred_time          text check (preferred_time in ('morning', 'afternoon', 'evening', 'night')),
  add column rest_days               smallint[] not null default '{}',   -- 0 = Monday … 6 = Sunday (used by the streak engine)
  add column height_cm               numeric(5,1) check (height_cm between 50 and 260),
  add column weight_kg               numeric(5,1) check (weight_kg between 20 and 400),
  add column daily_step_goal         int  not null default 10000 check (daily_step_goal between 1000 and 100000);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Users may edit their profile but never their own admin flag or status.
drop policy "profiles: update self" on public.profiles;
create policy "profiles: update self" on public.profiles
  for update using (id = auth.uid())
  with check (
    id = auth.uid()
    and is_admin = (select p.is_admin from public.profiles p where p.id = auth.uid())
    and status   = (select p.status   from public.profiles p where p.id = auth.uid())
  );

-- Usernames are public handles inside REPULSE; let the app check availability.
create or replace function public.username_available(p_username text)
returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where username = lower(p_username) and id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'));
$$;

-- =====================================================================
-- Squads: full creation form (§5B)
-- =====================================================================
alter table public.squads
  add column description         text check (char_length(description) <= 500),
  add column image_url           text,
  add column cover_url           text,
  add column max_members         int  not null default 30 check (max_members between 2 and 500),
  add column weekly_step_target  int  not null default 50000 check (weekly_step_target between 0 and 1000000),
  add column timezone            text not null default 'Asia/Kolkata',
  add column rules               text check (char_length(rules) <= 2000),
  add column archived_at         timestamptz,
  add column updated_at          timestamptz not null default now();

create trigger squads_updated_at before update on public.squads
  for each row execute function public.set_updated_at();

alter table public.squad_members
  add column invited_by uuid references public.profiles (id) on delete set null;

-- Old single-code invites are replaced by squad_invitations below.
drop function if exists public.join_squad_by_code(text);
drop function if exists public.regenerate_invite(uuid);
alter table public.squads drop column invite_code, drop column invite_active;

-- =====================================================================
-- Invitations (§5O): unique token, expiry, usage limit, revoke, who-invited-whom
-- =====================================================================
create table public.squad_invitations (
  id          uuid primary key default gen_random_uuid(),
  squad_id    uuid not null references public.squads (id) on delete cascade,
  token       text not null unique default encode(extensions.gen_random_bytes(9), 'hex'),
  created_by  uuid not null references public.profiles (id) on delete cascade,
  expires_at  timestamptz,                                   -- null = never expires
  max_uses    int check (max_uses is null or max_uses > 0),  -- null = unlimited
  use_count   int not null default 0,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index squad_invitations_squad_idx on public.squad_invitations (squad_id, created_at desc);

create table public.invitation_redemptions (
  invitation_id  uuid not null references public.squad_invitations (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  redeemed_at    timestamptz not null default now(),
  primary key (invitation_id, user_id)
);

alter table public.squad_invitations      enable row level security;
alter table public.invitation_redemptions enable row level security;

-- Squad admins (and the founder) see their squad's invitations; writes only through RPCs below.
create policy "invitations: squad admins read" on public.squad_invitations
  for select using (public.is_squad_admin(squad_id) or public.is_platform_admin());
create policy "redemptions: admins or self read" on public.invitation_redemptions
  for select using (
    user_id = auth.uid()
    or public.is_platform_admin()
    or exists (select 1 from public.squad_invitations i where i.id = invitation_id and public.is_squad_admin(i.squad_id))
  );
grant select on public.squad_invitations, public.invitation_redemptions to authenticated;

-- Status of an invitation token. Callable while signed out so the register screen can show the squad.
create or replace function public.invitation_status(p_token text)
returns table (status text, invitation_id uuid, squad_id uuid, squad_name text, inviter_name text)
language plpgsql stable security definer set search_path = public as $$
declare
  v record;
begin
  select i.id, i.squad_id, i.expires_at, i.max_uses, i.use_count, i.revoked_at,
         s.name, s.archived_at, s.max_members, p.display_name,
         (select count(*) from public.squad_members m where m.squad_id = s.id) as member_count
    into v
  from public.squad_invitations i
  join public.squads s on s.id = i.squad_id
  join public.profiles p on p.id = i.created_by
  where i.token = p_token;

  if not found then
    return query select 'invalid'::text, null::uuid, null::uuid, null::text, null::text;
    return;
  end if;

  return query select
    case
      when v.revoked_at is not null                                then 'revoked'
      when v.expires_at is not null and v.expires_at < now()       then 'expired'
      when v.max_uses is not null and v.use_count >= v.max_uses    then 'used_up'
      when v.archived_at is not null                               then 'squad_inactive'
      when v.member_count >= v.max_members                         then 'squad_full'
      else 'valid'
    end,
    v.id, v.squad_id, v.name, v.display_name;
end;
$$;

-- Internal: validate + consume an invitation for a user (row-locked so use_count is concurrency-safe).
create or replace function public._redeem_invitation(p_token text, p_user uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  st      record;
  v_multi boolean;
begin
  perform 1 from public.squad_invitations where token = p_token for update;
  select * into st from public.invitation_status(p_token);

  if st.status <> 'valid' then
    raise exception 'This invitation is %', replace(st.status, '_', ' ');
  end if;

  -- Already a member: nothing to consume (prevents duplicate memberships).
  if exists (select 1 from public.squad_members where squad_id = st.squad_id and user_id = p_user) then
    return st.squad_id;
  end if;

  select allow_multi_squad into v_multi from public.app_settings;
  if not coalesce(v_multi, true) and exists (select 1 from public.squad_members where user_id = p_user) then
    raise exception 'Members can only belong to one squad right now';
  end if;

  insert into public.squad_members (squad_id, user_id, invited_by)
  select st.squad_id, p_user, i.created_by from public.squad_invitations i where i.id = st.invitation_id;

  insert into public.invitation_redemptions (invitation_id, user_id) values (st.invitation_id, p_user)
  on conflict do nothing;

  update public.squad_invitations set use_count = use_count + 1 where id = st.invitation_id;
  return st.squad_id;
end;
$$;

-- Signed-in user accepts an invitation (e.g. joining a second squad).
create or replace function public.redeem_invitation(p_token text)
returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  return public._redeem_invitation(p_token, auth.uid());
end;
$$;

-- Squad admin / founder creates an invitation.
create or replace function public.create_invitation(p_squad uuid, p_expires_in_days int default 7, p_max_uses int default null)
returns public.squad_invitations
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_row public.squad_invitations;
begin
  if not (public.is_squad_admin(p_squad) or public.is_platform_admin()) then
    raise exception 'Only squad admins can create invitations';
  end if;
  insert into public.squad_invitations (squad_id, created_by, expires_at, max_uses)
  values (
    p_squad,
    auth.uid(),
    case when p_expires_in_days is null then null else now() + make_interval(days => p_expires_in_days) end,
    p_max_uses
  )
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.revoke_invitation(p_invitation uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_squad uuid;
begin
  select squad_id into v_squad from public.squad_invitations where id = p_invitation;
  if v_squad is null or not (public.is_squad_admin(v_squad) or public.is_platform_admin()) then
    raise exception 'Only squad admins can revoke invitations';
  end if;
  update public.squad_invitations set revoked_at = now() where id = p_invitation and revoked_at is null;
end;
$$;

-- Has the founder account been created yet? (Drives the one-time "create founder account" screen.)
create or replace function public.platform_bootstrapped()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles);
$$;

-- =====================================================================
-- Registration rule: first account = founder; everyone else needs a valid invitation.
-- The token travels in auth sign-up metadata (invite_token) and is redeemed atomically here.
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_first boolean := not exists (select 1 from public.profiles);
  v_token text    := nullif(new.raw_user_meta_data ->> 'invite_token', '');
begin
  if not v_first and v_token is null then
    raise exception 'REPULSE is invite-only. Register through an invitation link.';
  end if;

  insert into public.profiles (id, display_name, is_admin)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1), 'Member'),
    v_first
  );

  if not v_first then
    perform public._redeem_invitation(v_token, new.id);
  end if;
  return new;
end;
$$;

-- =====================================================================
-- Grants (Supabase grants EXECUTE on new functions to anon/authenticated by default – tighten it)
-- =====================================================================
revoke execute on function public._redeem_invitation(text, uuid) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

revoke execute on function public.redeem_invitation(text)             from public, anon;
revoke execute on function public.create_invitation(uuid, int, int)   from public, anon;
revoke execute on function public.revoke_invitation(uuid)             from public, anon;
grant  execute on function public.redeem_invitation(text)             to authenticated;
grant  execute on function public.create_invitation(uuid, int, int)   to authenticated;
grant  execute on function public.revoke_invitation(uuid)             to authenticated;

-- Needed before sign-in:
grant execute on function public.invitation_status(text)    to anon, authenticated;
grant execute on function public.platform_bootstrapped()    to anon, authenticated;
grant execute on function public.username_available(text)   to anon, authenticated;
