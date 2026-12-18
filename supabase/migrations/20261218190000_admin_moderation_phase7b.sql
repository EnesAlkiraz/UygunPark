-- Faz 7b: yönetim, askıya alma, destek, ters kayıt. MFA: N/A yerel/demo (tasarımda zorunlu).

alter table public.profiles
  add column if not exists suspended_at timestamptz;

alter table public.audit_log drop constraint if exists audit_log_action_chk;
alter table public.audit_log add constraint audit_log_action_chk check (
  action in (
    'spot_created',
    'spot_reported',
    'departure_started',
    'arrival_confirmed',
    'reward_redeemed',
    'reward_refunded',
    'reward_restocked',
    'spot_closed',
    'spot_admin_closed',
    'user_suspended',
    'ledger_reversed',
    'support_submitted'
  )
);

create table public.support_requests (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  subject text not null,
  body text not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint support_subject_chk check (char_length(subject) between 3 and 80),
  constraint support_body_chk check (char_length(body) between 10 and 2000)
);

create table public.user_notices (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  message text not null,
  severity text not null default 'info',
  dismissed_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint user_notices_message_chk check (char_length(message) between 1 and 500),
  constraint user_notices_severity_chk check (severity in ('info', 'warn'))
);

create index support_requests_user_idx on public.support_requests (user_id, created_at desc);
create index user_notices_active_idx on public.user_notices (user_id)
  where dismissed_at is null;

create trigger support_requests_set_updated_at
  before update on public.support_requests
  for each row execute function public.set_updated_at();
create trigger user_notices_set_updated_at
  before update on public.user_notices
  for each row execute function public.set_updated_at();
create trigger support_requests_reject_client_write
  before insert or update or delete on public.support_requests
  for each row execute function public.reject_client_write();
create trigger user_notices_reject_client_write
  before insert or update or delete on public.user_notices
  for each row execute function public.reject_client_write();

alter table public.support_requests enable row level security;
alter table public.support_requests force row level security;
alter table public.user_notices enable row level security;
alter table public.user_notices force row level security;
revoke all on table public.support_requests from public, anon, authenticated;
revoke all on table public.user_notices from public, anon, authenticated;

create policy support_requests_select_own on public.support_requests
  for select to authenticated
  using (user_id = auth.uid());

create policy user_notices_select_own on public.user_notices
  for select to authenticated
  using (user_id = auth.uid());

grant select on table public.support_requests to authenticated;
grant select on table public.user_notices to authenticated;

create function public.require_active_user()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'oturum gerekli' using errcode = '28000';
  end if;
  if exists (
    select 1
    from public.profiles as p
    where p.id = v_uid
      and p.suspended_at is not null
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
end;
$$;

create function public.require_user_not_suspended(p_user_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_user_id is null then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  if exists (
    select 1
    from public.profiles as p
    where p.id = p_user_id
      and p.suspended_at is not null
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.award_arrival_rewards(
  p_parker_id uuid,
  p_owner_id uuid,
  p_spot_id uuid,
  p_reservation_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_low uuid;
  v_high uuid;
  v_earned integer;
begin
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
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select count(*)
  into v_earned
  from public.token_ledger as t
  where t.user_id = p_owner_id
    and t.kind in ('park_earn', 'share_earn')
    and t.created_at > pg_catalog.now() - interval '1 day';
  if v_earned >= 5 then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  insert into public.token_ledger (user_id, kind, amount, spot_id, reservation_id, counterparty_id)
  values (p_parker_id, 'park_earn', 1, p_spot_id, p_reservation_id, p_owner_id);
  insert into public.token_ledger (user_id, kind, amount, spot_id, reservation_id, counterparty_id)
  values (p_owner_id, 'share_earn', 2, p_spot_id, p_reservation_id, p_parker_id);
  insert into public.reward_pairs (user_low, user_high, spot_id)
  values (v_low, v_high, p_spot_id);
end;
$$;

revoke all on function public.award_arrival_rewards(uuid, uuid, uuid, uuid) from public, anon, authenticated;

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
  v_bypass boolean;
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

  perform public.award_arrival_rewards(v_uid, v_owner, v_res.spot_id, v_res.id);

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

create or replace function public.create_parking_spot(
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
  perform public.require_active_user();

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
  perform public.require_active_user();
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

create or replace function public.redeem_reward(p_idempotency_key uuid, p_reward_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
  v_cost integer;
  v_balance integer;
  v_redemption uuid;
  v_code text;
  v_coupon_id uuid;
begin
  v_replay := public.rpc_begin('redeem_reward', p_idempotency_key, 10, 3600);
  if v_replay is not null then
    return v_replay;
  end if;
  perform public.require_active_user();

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('redeem:' || v_uid::text, 0::bigint)
  );

  select r.token_cost
  into v_cost
  from public.rewards as r
  where r.id = p_reward_id
    and r.active
    and r.stock > 0
    and (r.valid_until is null or r.valid_until > pg_catalog.now())
  for update;
  if not found then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select coalesce(sum(t.amount), 0)
  into v_balance
  from public.token_ledger as t
  where t.user_id = v_uid;
  if v_balance < v_cost then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select c.id, c.code
  into v_coupon_id, v_code
  from public.reward_coupons as c
  where c.reward_id = p_reward_id
    and c.redemption_id is null
    and (c.expires_at is null or c.expires_at > pg_catalog.now())
  order by c.created_at
  for update skip locked
  limit 1;
  if not found then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  update public.rewards
  set stock = stock - 1
  where id = p_reward_id
    and stock > 0;
  if not found then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  insert into public.reward_redemptions (user_id, reward_id, token_cost)
  values (v_uid, p_reward_id, v_cost)
  returning id into v_redemption;

  update public.reward_coupons
  set redemption_id = v_redemption
  where id = v_coupon_id;

  insert into public.token_ledger (user_id, kind, amount, redemption_id)
  values (v_uid, 'reward_spend', -v_cost, v_redemption);
  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'reward_redeemed', 'reward_redemptions', v_redemption);

  return public.rpc_finish(
    'redeem_reward',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true, 'redemption_id', v_redemption, 'coupon_code', v_code)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

create function public.submit_support_request(
  p_idempotency_key uuid,
  p_subject text,
  p_body text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
  v_id uuid;
begin
  v_replay := public.rpc_begin('submit_support_request', p_idempotency_key, 10, 3600);
  if v_replay is not null then
    return v_replay;
  end if;
  perform public.require_active_user();
  if p_subject is null or char_length(p_subject) not between 3 and 80
    or p_body is null or char_length(p_body) not between 10 and 2000 then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  insert into public.support_requests (user_id, subject, body)
  values (v_uid, p_subject, p_body)
  returning id into v_id;

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'support_submitted', 'support_requests', v_id);

  return public.rpc_finish(
    'submit_support_request',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true, 'request_id', v_id)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

create function public.list_user_notices()
returns setof public.user_notices
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'oturum gerekli' using errcode = '28000';
  end if;
  return query
  select n.*
  from public.user_notices as n
  where n.user_id = v_uid
    and n.dismissed_at is null
  order by n.created_at desc
  limit 20;
end;
$$;

create function public.dismiss_user_notice(p_notice_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_uid uuid := auth.uid();
  v_updated integer;
begin
  if v_uid is null or p_notice_id is null then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  update public.user_notices
  set dismissed_at = pg_catalog.now()
  where id = p_notice_id
    and user_id = v_uid
    and dismissed_at is null;
  get diagnostics v_updated = row_count;
  if v_updated <> 1 then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  return pg_catalog.jsonb_build_object('ok', true);
end;
$$;

create function public.admin_get_moderation_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_uid uuid := auth.uid();
  v_reports jsonb;
  v_abuse jsonb;
  v_rewards jsonb;
begin
  if v_uid is null or not public.is_app_admin() then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'spot_id', q.spot_id,
        'owner_id', q.owner_id,
        'status', q.status,
        'report_count', q.report_count
      )
      order by q.report_count desc
    ),
    '[]'::jsonb
  )
  into v_reports
  from (
    select s.id as spot_id, o.owner_id, s.status::text as status, count(distinct r.reporter_id)::integer as report_count
    from public.spot_reports as r
    join public.parking_spots as s on s.id = r.spot_id
  join public.spot_owners as o on o.spot_id = s.id
    where s.status in ('open', 'locked')
    group by s.id, o.owner_id, s.status
    having count(distinct r.reporter_id) >= 1
  ) as q;

  select coalesce(pg_catalog.jsonb_agg(to_jsonb(a)), '[]'::jsonb)
  into v_abuse
  from (
    select 'repeat_pair'::text as signal, rp.user_low::text as detail_a, rp.user_high::text as detail_b,
      count(*)::integer as metric
    from public.reward_pairs as rp
    where rp.created_at > pg_catalog.now() - interval '7 days'
    group by rp.user_low, rp.user_high
    having count(*) >= 3
    union all
    select 'new_accounts'::text, null::text, null::text,
      count(*)::integer
    from public.profiles as p
    where p.created_at > pg_catalog.now() - interval '24 hours'
    having count(*) >= 5
  ) as a;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', r.id,
        'title', r.title,
        'stock', r.stock,
        'token_cost', r.token_cost
      )
    ),
    '[]'::jsonb
  )
  into v_rewards
  from public.rewards as r
  where r.active;

  return pg_catalog.jsonb_build_object('reports', v_reports, 'abuse', v_abuse, 'rewards', v_rewards);
end;
$$;

create function public.admin_close_spot(p_idempotency_key uuid, p_spot_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
begin
  v_replay := public.rpc_begin('admin_close_spot', p_idempotency_key, 20, 3600);
  if v_replay is not null then
    return v_replay;
  end if;
  if not public.is_app_admin() then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  update public.parking_spots
  set status = 'closed'
  where id = p_spot_id
    and status in ('open', 'locked');
  if not found then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'spot_admin_closed', 'parking_spots', p_spot_id);

  return public.rpc_finish(
    'admin_close_spot',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

create function public.admin_suspend_user(p_idempotency_key uuid, p_target_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
begin
  v_replay := public.rpc_begin('admin_suspend_user', p_idempotency_key, 10, 3600);
  if v_replay is not null then
    return v_replay;
  end if;
  if not public.is_app_admin() or p_target_id is null or p_target_id = v_uid then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  if p_reason is null or char_length(p_reason) not between 3 and 200 then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  update public.profiles
  set suspended_at = pg_catalog.now()
  where id = p_target_id
    and suspended_at is null;
  if not found then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  insert into public.user_notices (user_id, message, severity)
  values (
    p_target_id,
    'Hesabınız askıya alındı: ' || left(p_reason, 120),
    'warn'
  );

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'user_suspended', 'profiles', p_target_id);

  return public.rpc_finish(
    'admin_suspend_user',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

create function public.admin_reverse_ledger(p_idempotency_key uuid, p_ledger_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
  v_row public.token_ledger%rowtype;
  v_new_id uuid;
begin
  v_replay := public.rpc_begin('admin_reverse_ledger', p_idempotency_key, 10, 3600);
  if v_replay is not null then
    return v_replay;
  end if;
  if not public.is_app_admin() or p_ledger_id is null then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select *
  into v_row
  from public.token_ledger as t
  where t.id = p_ledger_id
  for update;
  if not found or v_row.kind = 'reversal' then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.token_ledger as t
    where t.kind = 'reversal'
      and t.redemption_id is not distinct from v_row.redemption_id
      and t.user_id = v_row.user_id
      and t.amount = -v_row.amount
      and t.created_at > v_row.created_at
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  insert into public.token_ledger (user_id, kind, amount, spot_id, reservation_id, redemption_id, counterparty_id)
  values (
    v_row.user_id,
    'reversal',
    -v_row.amount,
    v_row.spot_id,
    v_row.reservation_id,
    v_row.redemption_id,
    v_row.counterparty_id
  )
  returning id into v_new_id;

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'ledger_reversed', 'token_ledger', v_new_id);

  return public.rpc_finish(
    'admin_reverse_ledger',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true, 'reversal_id', v_new_id)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

alter table public.idempotency_keys drop constraint if exists idempotency_keys_action_chk;
alter table public.idempotency_keys add constraint idempotency_keys_action_chk check (
  action in (
    'create_parking_spot',
    'report_spot',
    'start_departure',
    'confirm_arrival',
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

revoke all on function public.submit_support_request(uuid, text, text) from public, anon, authenticated;
revoke all on function public.list_user_notices() from public, anon, authenticated;
revoke all on function public.dismiss_user_notice(uuid) from public, anon, authenticated;
revoke all on function public.admin_get_moderation_dashboard() from public, anon, authenticated;
revoke all on function public.admin_close_spot(uuid, uuid) from public, anon, authenticated;
revoke all on function public.admin_suspend_user(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.admin_reverse_ledger(uuid, uuid) from public, anon, authenticated;

grant execute on function public.submit_support_request(uuid, text, text) to authenticated;
grant execute on function public.list_user_notices() to authenticated;
grant execute on function public.dismiss_user_notice(uuid) to authenticated;
grant execute on function public.admin_get_moderation_dashboard() to authenticated;
grant execute on function public.admin_close_spot(uuid, uuid) to authenticated;
grant execute on function public.admin_suspend_user(uuid, uuid, text) to authenticated;
grant execute on function public.admin_reverse_ledger(uuid, uuid) to authenticated;