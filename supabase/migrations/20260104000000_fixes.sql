-- REPULSE migration 4: fixes found by scripts/e2e-local.mjs.
-- 1) Creating a squad with insert … returning failed RLS: the creator only becomes a member in the
--    AFTER INSERT trigger, but the SELECT policy is checked for the returned row first.
-- 2) Soft-deleted workouts still counted in the squad leaderboard and squad streak.

drop policy "squads: members read" on public.squads;
create policy "squads: members or creator read" on public.squads
  for select using (public.is_squad_member(id) or created_by = auth.uid());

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
              where c.user_id = p.id and c.deleted_at is null and c.local_date between p_from and p_to), 0)::bigint
  from public.squad_members m
  join public.profiles p on p.id = m.user_id
  where m.squad_id = p_squad and public.is_squad_member(p_squad)
  order by 4 desc, 5 desc;
$$;

create or replace function public.squad_streak(p_squad uuid, p_timezone text default 'Asia/Kolkata')
returns int
language sql stable security definer set search_path = public as $$
  with days as (
    select distinct c.local_date as d
    from public.workout_checkins c
    join public.squad_members m on m.user_id = c.user_id and m.squad_id = p_squad
    where public.is_squad_member(p_squad) and c.deleted_at is null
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

-- 3) Soft delete: a direct UPDATE fails RLS (the deleted row no longer passes the SELECT policy), and the
--    open UPDATE policy let owners rewrite local_date / calories to fake streaks. Replace it with an RPC.
drop policy "checkins: soft delete own" on public.workout_checkins;

create or replace function public.delete_workout(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.workout_checkins set deleted_at = now()
  where id = p_id and user_id = auth.uid() and deleted_at is null;
  if not found then
    raise exception 'Workout not found';
  end if;
end;
$$;
revoke execute on function public.delete_workout(uuid) from public, anon;
grant  execute on function public.delete_workout(uuid) to authenticated;
