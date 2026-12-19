-- Doğrudan Park ettim: 100 m, fotoğraf, ilan kapatma, tek ödül.

alter table public.idempotency_keys drop constraint if exists idempotency_keys_action_chk;
alter table public.idempotency_keys add constraint idempotency_keys_action_chk check (
  action in (
    'create_parking_spot',
    'report_spot',
    'start_departure',
    'confirm_arrival',
    'confirm_park',
    'redeem_reward',
    'refund_redemption',
    'admin_restock_reward',
    'cancel_parking_spot',
    'cancel_reservation',
    'mark_spot_gone',
    'submit_support_request',
    'admin_close_spot',
    'admin_suspend_user',
    'admin_reverse_ledger'
  )
);

alter table public.rpc_hits drop constraint if exists rpc_hits_action_chk;
alter table public.rpc_hits add constraint rpc_hits_action_chk check (
  action in (
    'create_parking_spot',
    'report_spot',
    'start_departure',
    'confirm_arrival',
    'confirm_park',
    'redeem_reward',
    'refund_redemption',
    'admin_restock_reward',
    'cancel_parking_spot',
    'cancel_reservation',
    'mark_spot_gone',
    'submit_support_request',
    'admin_close_spot',
    'admin_suspend_user',
    'admin_reverse_ledger'
  )
);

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

  perform public.award_arrival_rewards(v_uid, v_owner, p_spot_id, v_reservation);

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
    pg_catalog.jsonb_build_object('ok', true, 'tokens_awarded', 1)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

revoke all on function public.confirm_park(uuid, uuid, double precision, double precision, double precision, text) from public, anon, authenticated;
grant execute on function public.confirm_park(uuid, uuid, double precision, double precision, double precision, text) to authenticated;
