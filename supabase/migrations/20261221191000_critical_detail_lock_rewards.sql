-- İlan detayı, aktif rezervasyon koordinatı, ayırt edilebilir kilit hataları,
-- günlük jeton tavanında varışın kaydı.

create function public.get_parking_spot_detail(p_spot_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.now();
  v_row jsonb;
begin
  if v_uid is null or p_spot_id is null then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select pg_catalog.jsonb_build_object(
    'id', s.id,
    'lat', extensions.st_y(s.geog::extensions.geometry),
    'lng', extensions.st_x(s.geog::extensions.geometry),
    'fill_eta_minutes', s.fill_eta_minutes,
    'vehicle_class', s.vehicle_class,
    'length_band', s.length_band,
    'accuracy_m', s.accuracy_m,
    'created_at', s.created_at,
    'updated_at', s.updated_at,
    'owner_id', o.owner_id,
    'photo_path', o.photo_path
  )
  into v_row
  from public.parking_spots as s
  inner join public.spot_owners as o on o.spot_id = s.id
  where s.id = p_spot_id
    and s.expires_at > v_now
    and (
      s.status = 'open'
      or (
        s.status = 'locked'
        and (
          o.owner_id = v_uid
          or exists (
            select 1
            from public.reservations as r
            where r.spot_id = s.id
              and r.user_id = v_uid
              and r.status = 'active'
              and r.expires_at > v_now
          )
        )
      )
    );

  return v_row;
end;
$$;

revoke all on function public.get_parking_spot_detail(uuid) from public, anon, authenticated;
grant execute on function public.get_parking_spot_detail(uuid) to authenticated;

create function public.get_active_reservation()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.now();
  v_row jsonb;
begin
  if v_uid is null then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select pg_catalog.jsonb_build_object(
    'id', r.id,
    'spot_id', r.spot_id,
    'expires_at', r.expires_at,
    'status', r.status,
    'lat', extensions.st_y(s.geog::extensions.geometry),
    'lng', extensions.st_x(s.geog::extensions.geometry)
  )
  into v_row
  from public.reservations as r
  inner join public.parking_spots as s on s.id = r.spot_id
  where r.user_id = v_uid
    and r.status = 'active'
    and r.expires_at > v_now
  limit 1;

  return v_row;
end;
$$;

revoke all on function public.get_active_reservation() from public, anon, authenticated;
grant execute on function public.get_active_reservation() to authenticated;

drop function if exists public.start_departure(uuid, uuid);

create function public.start_departure(p_idempotency_key uuid, p_spot_id uuid)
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
  perform public.require_active_user();
  perform public.sweep_due();

  if exists (
    select 1
    from public.spot_owners as o
    where o.spot_id = p_spot_id
      and o.owner_id = v_uid
  ) then
    raise exception 'spot_own' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.reservations as r
    where r.user_id = v_uid
      and r.status = 'active'
      and r.expires_at > pg_catalog.now()
  ) then
    raise exception 'spot_busy' using errcode = 'P0001';
  end if;

  select s.status, s.expires_at
  into v_status, v_expires
  from public.parking_spots as s
  where s.id = p_spot_id
  for update;
  if not found or v_expires <= pg_catalog.now() or v_status = 'closed' then
    raise exception 'spot_expired' using errcode = 'P0001';
  end if;
  if v_status = 'locked' then
    raise exception 'spot_locked' using errcode = 'P0001';
  end if;
  if v_status <> 'open' then
    raise exception 'spot_expired' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.reservations as r
    where r.spot_id = p_spot_id
      and r.status = 'active'
      and r.expires_at > pg_catalog.now()
  ) then
    raise exception 'spot_locked' using errcode = 'P0001';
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
    raise exception 'spot_locked' using errcode = 'P0001';
  end if;

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'departure_started', 'reservations', v_reservation);

  return public.rpc_finish(
    'start_departure',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true, 'reservation_id', v_reservation, 'expires_at', v_lock_until)
  );
exception
  when unique_violation then
    raise exception 'spot_locked' using errcode = 'P0001';
  when check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

revoke all on function public.start_departure(uuid, uuid) from public, anon, authenticated;
grant execute on function public.start_departure(uuid, uuid) to authenticated;

drop function if exists public.award_arrival_rewards(uuid, uuid, uuid, uuid);

create function public.award_arrival_rewards(
  p_parker_id uuid,
  p_owner_id uuid,
  p_spot_id uuid,
  p_reservation_id uuid
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_low uuid;
  v_high uuid;
  v_earned integer;
begin
  if auth.uid() is null then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  if p_parker_id is null or p_owner_id is null or p_parker_id = p_owner_id then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  perform public.require_user_not_suspended(p_parker_id);
  perform public.require_user_not_suspended(p_owner_id);

  v_low := least(p_parker_id, p_owner_id);
  v_high := greatest(p_parker_id, p_owner_id);
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('pair:' || v_low::text || ':' || v_high::text, 0::bigint)
  );
  if p_parker_id < p_owner_id then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('earn:' || p_parker_id::text, 0::bigint)
    );
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('earn:' || p_owner_id::text, 0::bigint)
    );
  else
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('earn:' || p_owner_id::text, 0::bigint)
    );
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('earn:' || p_parker_id::text, 0::bigint)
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
  where t.user_id = p_parker_id
    and t.kind in ('park_earn', 'share_earn')
    and t.created_at > pg_catalog.now() - interval '1 day';
  if v_earned >= 5 then
    return 0;
  end if;

  select count(*)
  into v_earned
  from public.token_ledger as t
  where t.user_id = p_owner_id
    and t.kind in ('park_earn', 'share_earn')
    and t.created_at > pg_catalog.now() - interval '1 day';
  if v_earned >= 5 then
    return 0;
  end if;

  insert into public.token_ledger (user_id, kind, amount, spot_id, reservation_id, counterparty_id)
  values (p_parker_id, 'park_earn', 1, p_spot_id, p_reservation_id, p_owner_id);
  insert into public.token_ledger (user_id, kind, amount, spot_id, reservation_id, counterparty_id)
  values (p_owner_id, 'share_earn', 2, p_spot_id, p_reservation_id, p_parker_id);
  insert into public.reward_pairs (user_low, user_high, spot_id)
  values (v_low, v_high, p_spot_id);
  return 1;
end;
$$;

revoke all on function public.award_arrival_rewards(uuid, uuid, uuid, uuid) from public, anon, authenticated;

drop function if exists public.confirm_arrival(uuid, uuid, double precision, double precision, double precision);

create function public.confirm_arrival(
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
  v_bypass boolean;
  v_tokens integer;
begin
  v_replay := public.rpc_begin('confirm_arrival', p_idempotency_key, 20, 3600);
  if v_replay is not null then
    return v_replay;
  end if;
  perform public.require_active_user();

  select *
  into v_res
  from public.reservations as r
  where r.id = p_reservation_id
    and r.user_id = v_uid
  for update;
  if not found then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  if v_res.status = 'arrived' then
    return public.rpc_finish(
      'confirm_arrival',
      p_idempotency_key,
      pg_catalog.jsonb_build_object('ok', true, 'tokens_awarded', 0)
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

  v_tokens := public.award_arrival_rewards(v_uid, v_owner, v_res.spot_id, v_res.id);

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
    pg_catalog.jsonb_build_object('ok', true, 'tokens_awarded', coalesce(v_tokens, 0))
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

revoke all on function public.confirm_arrival(uuid, uuid, double precision, double precision, double precision) from public, anon, authenticated;
grant execute on function public.confirm_arrival(uuid, uuid, double precision, double precision, double precision) to authenticated;

drop function if exists public.confirm_park(uuid, uuid, double precision, double precision, double precision, text);

create function public.confirm_park(
  p_idempotency_key uuid,
  p_spot_id uuid,
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m double precision,
  p_photo_path text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
  v_geog extensions.geography;
  v_status public.spot_status;
  v_owner uuid;
  v_res public.reservations%rowtype;
  v_reservation uuid;
  v_other uuid;
  v_tokens integer;
begin
  v_replay := public.rpc_begin('confirm_park', p_idempotency_key, 20, 3600);
  if v_replay is not null then
    return v_replay;
  end if;
  perform public.require_active_user();
  perform public.sweep_due();

  if v_uid is null
    or p_spot_id is null
    or p_accuracy_m is null or p_accuracy_m < 0 or p_accuracy_m > 50
    or p_lat is null or p_lat < -90 or p_lat > 90
    or p_lng is null or p_lng < -180 or p_lng > 180
    or p_photo_path is distinct from (v_uid::text || '/park-' || p_idempotency_key::text || '.jpg') then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from storage.objects as o
    where o.bucket_id = 'spot-photos'
      and o.name = p_photo_path
      and pg_catalog.split_part(o.name, '/', 1) = v_uid::text
      and o.metadata->>'mimetype' = 'image/jpeg'
      and coalesce((o.metadata->>'size')::bigint, 0) between 1 and 1572864
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select s.geog, s.status
  into v_geog, v_status
  from public.parking_spots as s
  where s.id = p_spot_id
  for update;
  if not found or v_status not in ('open', 'locked') then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  if not extensions.st_dwithin(
    v_geog,
    extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography,
    100
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select o.owner_id
  into v_owner
  from public.spot_owners as o
  where o.spot_id = p_spot_id;
  if v_owner is null or v_owner = v_uid then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select r.user_id
  into v_other
  from public.reservations as r
  where r.spot_id = p_spot_id
    and r.status = 'active'
    and r.expires_at > pg_catalog.now()
  for update;
  if v_other is not null and v_other <> v_uid then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select *
  into v_res
  from public.reservations as r
  where r.user_id = v_uid
    and r.status = 'active'
    and r.expires_at > pg_catalog.now()
  for update;
  if found and v_res.spot_id <> p_spot_id then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  if found and v_res.spot_id = p_spot_id then
    v_reservation := v_res.id;
  else
    insert into public.reservations (user_id, spot_id, status, expires_at)
    values (v_uid, p_spot_id, 'active', pg_catalog.now() + interval '10 minutes')
    returning id into v_reservation;
  end if;

  v_tokens := public.award_arrival_rewards(v_uid, v_owner, p_spot_id, v_reservation);

  update public.reservations
  set status = 'arrived',
    arrived_at = pg_catalog.now(),
    accuracy_m = p_accuracy_m
  where id = v_reservation;

  update public.parking_spots
  set status = 'closed'
  where id = p_spot_id
    and status in ('open', 'locked');

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'arrival_confirmed', 'reservations', v_reservation);

  return public.rpc_finish(
    'confirm_park',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true, 'tokens_awarded', coalesce(v_tokens, 0))
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

revoke all on function public.confirm_park(uuid, uuid, double precision, double precision, double precision, text) from public, anon, authenticated;
grant execute on function public.confirm_park(uuid, uuid, double precision, double precision, double precision, text) to authenticated;
