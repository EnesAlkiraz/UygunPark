-- Faz 7: kupon havuzu, varış ödülü fonksiyonu, iade ve admin stok.

alter table public.rewards
  add column if not exists valid_until timestamptz;

alter table public.reward_redemptions
  add column if not exists refunded_at timestamptz;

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
    'spot_closed'
  )
);

create table public.reward_coupons (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  reward_id uuid not null references public.rewards (id) on delete restrict,
  code text not null,
  redemption_id uuid references public.reward_redemptions (id) on delete set null,
  expires_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint reward_coupons_code_chk check (char_length(code) between 6 and 64)
);

create unique index reward_coupons_one_redemption
  on public.reward_coupons (redemption_id)
  where redemption_id is not null;
create index reward_coupons_pool_idx
  on public.reward_coupons (reward_id)
  where redemption_id is null;
create unique index reward_coupons_code_unique on public.reward_coupons (code);

create trigger reward_coupons_set_updated_at
  before update on public.reward_coupons
  for each row execute function public.set_updated_at();
create trigger reward_coupons_reject_client_write
  before insert or update or delete on public.reward_coupons
  for each row execute function public.reject_client_write();

alter table public.reward_coupons enable row level security;
alter table public.reward_coupons force row level security;
revoke all on table public.reward_coupons from public, anon, authenticated;

create function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles as r
    where r.user_id = auth.uid()
      and r.role = 'admin'
  );
$$;

revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated;

create function public.award_arrival_rewards(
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

create function public.refund_redemption(p_idempotency_key uuid, p_redemption_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
  v_row public.reward_redemptions%rowtype;
  v_coupon_expired boolean;
begin
  v_replay := public.rpc_begin('refund_redemption', p_idempotency_key, 10, 3600);
  if v_replay is not null then
    return v_replay;
  end if;

  select *
  into v_row
  from public.reward_redemptions as rr
  where rr.id = p_redemption_id
    and (rr.user_id = v_uid or public.is_app_admin())
  for update;
  if not found or v_row.refunded_at is not null then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select exists (
    select 1
    from public.reward_coupons as c
    where c.redemption_id = p_redemption_id
      and c.expires_at is not null
      and c.expires_at <= pg_catalog.now()
  )
  into v_coupon_expired;
  if not v_coupon_expired and not public.is_app_admin() then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('redeem:' || v_row.user_id::text, 0::bigint)
  );

  insert into public.token_ledger (user_id, kind, amount, redemption_id)
  values (v_row.user_id, 'reversal', v_row.token_cost, p_redemption_id);

  update public.rewards
  set stock = stock + 1
  where id = v_row.reward_id;

  update public.reward_redemptions
  set refunded_at = pg_catalog.now()
  where id = p_redemption_id;

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'reward_refunded', 'reward_redemptions', p_redemption_id);

  return public.rpc_finish(
    'refund_redemption',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

create function public.admin_restock_reward(
  p_idempotency_key uuid,
  p_reward_id uuid,
  p_amount integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_replay jsonb;
begin
  v_replay := public.rpc_begin('admin_restock_reward', p_idempotency_key, 20, 3600);
  if v_replay is not null then
    return v_replay;
  end if;
  if not public.is_app_admin() then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  if p_amount is null or p_amount < 1 or p_amount > 500 then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  update public.rewards
  set stock = stock + p_amount
  where id = p_reward_id
    and active;
  if not found then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'reward_restocked', 'rewards', p_reward_id);

  return public.rpc_finish(
    'admin_restock_reward',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true)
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
    'refund_redemption',
    'admin_restock_reward',
    'cancel_parking_spot',
    'cancel_reservation',
    'mark_spot_gone'
  )
);

revoke all on function public.confirm_arrival(uuid, uuid, double precision, double precision, double precision)
  from public, anon, authenticated;
revoke all on function public.redeem_reward(uuid, uuid) from public, anon, authenticated;
revoke all on function public.refund_redemption(uuid, uuid) from public, anon, authenticated;
revoke all on function public.admin_restock_reward(uuid, uuid, integer) from public, anon, authenticated;

grant execute on function public.confirm_arrival(uuid, uuid, double precision, double precision, double precision)
  to authenticated;
grant execute on function public.redeem_reward(uuid, uuid) to authenticated;
grant execute on function public.refund_redemption(uuid, uuid) to authenticated;
grant execute on function public.admin_restock_reward(uuid, uuid, integer) to authenticated;

insert into public.rewards (id, title, token_cost, stock, active, valid_until)
values
  (
    'b1000000-0000-4000-8000-000000000001',
    'Akaryakıt kuponu (50 TL)',
    8,
    3,
    true,
    pg_catalog.now() + interval '365 days'
  ),
  (
    'b1000000-0000-4000-8000-000000000002',
    'Yemeksepeti kuponu (75 TL)',
    6,
    3,
    true,
    pg_catalog.now() + interval '365 days'
  ),
  (
    'b1000000-0000-4000-8000-000000000003',
    'Spotify Premium (1 ay)',
    10,
    2,
    true,
    pg_catalog.now() + interval '365 days'
  )
on conflict (id) do update
set title = excluded.title,
  token_cost = excluded.token_cost,
  stock = excluded.stock,
  active = excluded.active,
  valid_until = excluded.valid_until;

insert into public.reward_coupons (reward_id, code, expires_at)
select r.id, c.code, pg_catalog.now() + interval '180 days'
from public.rewards as r
cross join lateral (
  values
    ('AKR-DEMO-0001'),
    ('AKR-DEMO-0002'),
    ('AKR-DEMO-0003')
) as c(code)
where r.id = 'b1000000-0000-4000-8000-000000000001'
on conflict do nothing;

insert into public.reward_coupons (reward_id, code, expires_at)
select r.id, c.code, pg_catalog.now() + interval '180 days'
from public.rewards as r
cross join lateral (
  values
    ('YMK-DEMO-0001'),
    ('YMK-DEMO-0002'),
    ('YMK-DEMO-0003')
) as c(code)
where r.id = 'b1000000-0000-4000-8000-000000000002'
on conflict do nothing;

insert into public.reward_coupons (reward_id, code, expires_at)
select r.id, c.code, pg_catalog.now() + interval '180 days'
from public.rewards as r
cross join lateral (
  values
    ('SPT-DEMO-0001'),
    ('SPT-DEMO-0002')
) as c(code)
where r.id = 'b1000000-0000-4000-8000-000000000003'
on conflict do nothing;