-- Rezervasyon: kilit güncelleme, 30 m varış, iptal, yer dolmuş, invalid rapor kuralı.

alter table public.idempotency_keys drop constraint if exists idempotency_keys_action_chk;
alter table public.idempotency_keys add constraint idempotency_keys_action_chk check (
  action in (
    'create_parking_spot',
    'report_spot',
    'start_departure',
    'confirm_arrival',
    'redeem_reward',
    'cancel_parking_spot',
    'cancel_reservation',
    'mark_spot_gone'
  )
);

alter table public.rpc_hits drop constraint if exists rpc_hits_action_chk;
alter table public.rpc_hits add constraint rpc_hits_action_chk check (
  action in (
    'create_parking_spot',
    'report_spot',
    'start_departure',
    'confirm_arrival',
    'redeem_reward',
    'cancel_parking_spot',
    'cancel_reservation',
    'mark_spot_gone'
  )
);

create or replace function public.report_spot(
  p_idempotency_key uuid,
  p_spot_id uuid,
  p_kind public.report_kind
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
  v_status public.spot_status;
  v_count integer;
begin
  v_replay := public.rpc_begin('report_spot', p_idempotency_key, 30, 3600);
  if v_replay is not null then
    return v_replay;
  end if;

  select s.status
  into v_status
  from public.parking_spots as s
  where s.id = p_spot_id
  for update;
  if not found then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  insert into public.spot_reports (spot_id, reporter_id, kind)
  values (p_spot_id, v_uid, p_kind)
  on conflict (spot_id, reporter_id) do nothing;

  if p_kind = 'invalid' then
    select count(distinct r.reporter_id)
    into v_count
    from public.spot_reports as r
    join public.profiles as p on p.id = r.reporter_id
    join auth.users as u on u.id = r.reporter_id
    where r.spot_id = p_spot_id
      and r.kind = 'invalid'
      and p.declared_adult
      and u.email_confirmed_at is not null;

    if v_count >= 2 and v_status in ('open', 'locked') then
      update public.reservations
      set status = 'cancelled'
      where spot_id = p_spot_id
        and status = 'active';
      update public.parking_spots
      set status = 'closed'
      where id = p_spot_id
        and status in ('open', 'locked');
      insert into public.audit_log (actor_id, action, entity, entity_id)
      values (v_uid, 'spot_closed', 'parking_spots', p_spot_id);
    end if;
  end if;

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'spot_reported', 'spot_reports', p_spot_id);

  return public.rpc_finish(
    'report_spot',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true, 'spot_id', p_spot_id)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

create or replace function public.start_departure(p_idempotency_key uuid, p_spot_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
  v_status public.spot_status;
  v_expires timestamptz;
  v_reservation uuid := pg_catalog.gen_random_uuid();
  v_lock_until timestamptz;
  v_updated integer;
begin
  v_replay := public.rpc_begin('start_departure', p_idempotency_key, 10, 3600);
  if v_replay is not null then
    return v_replay;
  end if;
  perform public.sweep_due();

  if exists (
    select 1
    from public.spot_owners as o
    where o.spot_id = p_spot_id
      and o.owner_id = v_uid
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.reservations as r
    where r.user_id = v_uid
      and r.status = 'active'
      and r.expires_at > pg_catalog.now()
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select s.status, s.expires_at
  into v_status, v_expires
  from public.parking_spots as s
  where s.id = p_spot_id
  for update;
  if not found or v_status <> 'open' or v_expires <= pg_catalog.now() then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.reservations as r
    where r.spot_id = p_spot_id
      and r.status = 'active'
      and r.expires_at > pg_catalog.now()
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  v_lock_until := least(pg_catalog.now() + interval '10 minutes', v_expires);
  insert into public.reservations (id, user_id, spot_id, status, expires_at)
  values (v_reservation, v_uid, p_spot_id, 'active', v_lock_until);

  update public.parking_spots
  set status = 'locked'
  where id = p_spot_id
    and status = 'open';
  get diagnostics v_updated = row_count;
  if v_updated <> 1 then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'departure_started', 'reservations', v_reservation);

  return public.rpc_finish(
    'start_departure',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true, 'reservation_id', v_reservation, 'expires_at', v_lock_until)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

create or replace function public.confirm_arrival(
  p_idempotency_key uuid,
  p_reservation_id uuid,
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m double precision
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
  v_res public.reservations%rowtype;
  v_geog extensions.geography;
  v_status public.spot_status;
  v_owner uuid;
  v_low uuid;
  v_high uuid;
  v_bypass boolean := false;
  v_earned integer;
begin
  v_replay := public.rpc_begin('confirm_arrival', p_idempotency_key, 20, 3600);
  if v_replay is not null then
    return v_replay;
  end if;
  perform public.sweep_due();

  select *
  into v_res
  from public.reservations
  where id = p_reservation_id
    and user_id = v_uid
  for update;
  if not found then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  if v_res.status = 'arrived' then
    return public.rpc_finish(
      'confirm_arrival',
      p_idempotency_key,
      pg_catalog.jsonb_build_object('ok', true)
    );
  end if;
  if v_res.status <> 'active' or v_res.expires_at <= pg_catalog.now() then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select s.geog, s.status
  into v_geog, v_status
  from public.parking_spots as s
  where s.id = v_res.spot_id
  for update;
  if not found or v_status <> 'locked' then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select o.owner_id
  into v_owner
  from public.spot_owners as o
  where o.spot_id = v_res.spot_id;
  if v_owner is null or v_owner = v_uid then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select s.demo_arrival_bypass
  into v_bypass
  from public.app_settings as s
  where s.id = 1;
  if coalesce(v_bypass, false) = false then
    if p_accuracy_m is null or p_accuracy_m < 0 or p_accuracy_m > 50
      or p_lat is null or p_lat < -90 or p_lat > 90
      or p_lng is null or p_lng < -180 or p_lng > 180
      or not extensions.st_dwithin(
        v_geog,
        extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography,
        30
      ) then
      raise exception 'işlem reddedildi' using errcode = '42501';
    end if;
  end if;

  v_low := least(v_uid, v_owner);
  v_high := greatest(v_uid, v_owner);
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('pair:' || v_low::text || ':' || v_high::text, 0::bigint)
  );
  if v_uid < v_owner then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('earn:' || v_uid::text, 0::bigint)
    );
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('earn:' || v_owner::text, 0::bigint)
    );
  else
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('earn:' || v_owner::text, 0::bigint)
    );
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('earn:' || v_uid::text, 0::bigint)
    );
  end if;

  if exists (
    select 1
    from public.reward_pairs as rp
    where rp.user_low = v_low
      and rp.user_high = v_high
      and rp.created_at > pg_catalog.now() - interval '24 hours'
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select count(*)
  into v_earned
  from public.token_ledger as t
  where t.user_id = v_uid
    and t.kind in ('park_earn', 'share_earn')
    and t.created_at > pg_catalog.now() - interval '1 day';
  if v_earned >= 5 then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  select count(*)
  into v_earned
  from public.token_ledger as t
  where t.user_id = v_owner
    and t.kind in ('park_earn', 'share_earn')
    and t.created_at > pg_catalog.now() - interval '1 day';
  if v_earned >= 5 then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  insert into public.token_ledger (user_id, kind, amount, spot_id, reservation_id, counterparty_id)
  values (v_uid, 'park_earn', 1, v_res.spot_id, v_res.id, v_owner);
  insert into public.token_ledger (user_id, kind, amount, spot_id, reservation_id, counterparty_id)
  values (v_owner, 'share_earn', 2, v_res.spot_id, v_res.id, v_uid);
  insert into public.reward_pairs (user_low, user_high, spot_id)
  values (v_low, v_high, v_res.spot_id);

  update public.reservations
  set status = 'arrived',
    arrived_at = pg_catalog.now(),
    accuracy_m = case
      when p_accuracy_m between 0 and 50 then p_accuracy_m
      else null
    end
  where id = v_res.id;
  update public.parking_spots
  set status = 'closed'
  where id = v_res.spot_id
    and status = 'locked';
  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'arrival_confirmed', 'reservations', v_res.id);

  return public.rpc_finish(
    'confirm_arrival',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

create function public.cancel_reservation(p_idempotency_key uuid, p_reservation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
  v_res public.reservations%rowtype;
begin
  v_replay := public.rpc_begin('cancel_reservation', p_idempotency_key, 20, 3600);
  if v_replay is not null then
    return v_replay;
  end if;
  perform public.sweep_due();

  select *
  into v_res
  from public.reservations
  where id = p_reservation_id
    and user_id = v_uid
  for update;
  if not found then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  if v_res.status = 'cancelled' then
    return public.rpc_finish(
      'cancel_reservation',
      p_idempotency_key,
      pg_catalog.jsonb_build_object('ok', true)
    );
  end if;
  if v_res.status <> 'active' or v_res.expires_at <= pg_catalog.now() then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  update public.reservations
  set status = 'cancelled'
  where id = v_res.id;

  update public.parking_spots
  set status = 'open'
  where id = v_res.spot_id
    and status = 'locked';

  return public.rpc_finish(
    'cancel_reservation',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

create function public.mark_spot_gone(p_idempotency_key uuid, p_reservation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
  v_res public.reservations%rowtype;
begin
  v_replay := public.rpc_begin('mark_spot_gone', p_idempotency_key, 20, 3600);
  if v_replay is not null then
    return v_replay;
  end if;
  perform public.sweep_due();

  select *
  into v_res
  from public.reservations
  where id = p_reservation_id
    and user_id = v_uid
  for update;
  if not found then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  if v_res.status <> 'active' or v_res.expires_at <= pg_catalog.now() then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  update public.reservations
  set status = 'cancelled'
  where id = v_res.id;

  update public.parking_spots
  set status = 'closed'
  where id = v_res.spot_id
    and status in ('open', 'locked');

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'spot_closed', 'parking_spots', v_res.spot_id);

  return public.rpc_finish(
    'mark_spot_gone',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true, 'spot_id', v_res.spot_id)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

revoke all on function public.cancel_reservation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.cancel_reservation(uuid, uuid) to authenticated;

revoke all on function public.mark_spot_gone(uuid, uuid) from public, anon, authenticated;
grant execute on function public.mark_spot_gone(uuid, uuid) to authenticated;