-- Paylaşım: fotoğraf yolu sahibi satırında, iptal RPC. Edge Function yok.

alter table public.idempotency_keys drop constraint if exists idempotency_keys_action_chk;
alter table public.idempotency_keys add constraint idempotency_keys_action_chk check (
  action in (
    'create_parking_spot',
    'report_spot',
    'start_departure',
    'confirm_arrival',
    'redeem_reward',
    'cancel_parking_spot'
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
    'cancel_parking_spot'
  )
);

alter table public.spot_owners
  add column photo_path text;

alter table public.spot_owners
  add constraint spot_owners_photo_chk check (
    photo_path is null
    or photo_path ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\.jpg$'
  );

drop function if exists public.create_parking_spot(
  uuid,
  double precision,
  double precision,
  double precision,
  smallint,
  public.vehicle_class,
  public.length_band
);

create function public.create_parking_spot(
  p_idempotency_key uuid,
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m double precision,
  p_fill_eta_minutes smallint,
  p_vehicle_class public.vehicle_class,
  p_length_band public.length_band,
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
  v_spot uuid := pg_catalog.gen_random_uuid();
  v_count integer;
begin
  v_replay := public.rpc_begin('create_parking_spot', p_idempotency_key, 5, 3600);
  if v_replay is not null then
    return v_replay;
  end if;

  if v_uid is null
    or p_lat is null or p_lat < -90 or p_lat > 90
    or p_lng is null or p_lng < -180 or p_lng > 180
    or p_accuracy_m is null or p_accuracy_m < 0 or p_accuracy_m > 50
    or p_fill_eta_minutes not in (5, 10, 15)
    or p_vehicle_class is null
    or p_length_band is null
    or p_photo_path is distinct from (v_uid::text || '/' || p_idempotency_key::text || '.jpg') then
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

  if exists (
    select 1
    from public.spot_owners as o
    join public.parking_spots as s on s.id = o.spot_id
    where o.owner_id = v_uid
      and s.created_at > pg_catalog.now() - pg_catalog.make_interval(secs => 20)
  ) then
    raise exception 'istek sınırı aşıldı' using errcode = '53400';
  end if;

  select count(*)
  into v_count
  from public.spot_owners as o
  join public.parking_spots as s on s.id = o.spot_id
  where o.owner_id = v_uid
    and s.created_at > pg_catalog.now() - interval '1 day';
  if v_count >= 5 then
    raise exception 'istek sınırı aşıldı' using errcode = '53400';
  end if;

  insert into public.parking_spots (
    id, status, geog, fill_eta_minutes, vehicle_class, length_band, accuracy_m, expires_at
  ) values (
    v_spot,
    'open',
    extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography,
    p_fill_eta_minutes,
    p_vehicle_class,
    p_length_band,
    p_accuracy_m,
    pg_catalog.now() + interval '30 minutes'
  );
  insert into public.spot_owners (spot_id, owner_id, photo_path)
  values (v_spot, v_uid, p_photo_path);
  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'spot_created', 'parking_spots', v_spot);

  return public.rpc_finish(
    'create_parking_spot',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true, 'spot_id', v_spot)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

create function public.cancel_parking_spot(p_idempotency_key uuid, p_spot_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
begin
  v_replay := public.rpc_begin('cancel_parking_spot', p_idempotency_key, 20, 3600);
  if v_replay is not null then
    return v_replay;
  end if;

  if v_uid is null or p_spot_id is null or not exists (
    select 1
    from public.spot_owners as o
    where o.spot_id = p_spot_id
      and o.owner_id = v_uid
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  update public.parking_spots
  set status = 'closed'
  where id = p_spot_id
    and status = 'open';
  if not found then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'spot_closed', 'parking_spots', p_spot_id);

  return public.rpc_finish(
    'cancel_parking_spot',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true, 'spot_id', p_spot_id)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

revoke all on function public.create_parking_spot(
  uuid,
  double precision,
  double precision,
  double precision,
  smallint,
  public.vehicle_class,
  public.length_band,
  text
) from public, anon, authenticated;
grant execute on function public.create_parking_spot(
  uuid,
  double precision,
  double precision,
  double precision,
  smallint,
  public.vehicle_class,
  public.length_band,
  text
) to authenticated;

revoke all on function public.cancel_parking_spot(uuid, uuid) from public, anon, authenticated;
grant execute on function public.cancel_parking_spot(uuid, uuid) to authenticated;
