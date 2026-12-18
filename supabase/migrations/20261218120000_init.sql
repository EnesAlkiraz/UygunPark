-- UygunPark demo şeması. İstemci jeton, ödül, kilit ve durum yazamaz.
-- İlan ömrü 30 dk; tahmini dolma 5/10/15. Demo varış atlatması varsayılan kapalı.

create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

create type public.vehicle_class as enum ('motorcycle', 'car', 'suv');
create type public.length_band as enum ('lt_4m', 'm_4_to_4_5', 'gt_4_5');
create type public.spot_status as enum ('open', 'locked', 'closed', 'expired');
create type public.reservation_status as enum ('active', 'arrived', 'cancelled', 'expired');
create type public.ledger_kind as enum ('park_earn', 'share_earn', 'reward_spend', 'reversal');
create type public.report_kind as enum ('still_there', 'gone', 'invalid');
create type public.app_role as enum ('moderator', 'admin');

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

create function public.reject_client_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create function public.block_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

create function public.profiles_lock_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  return new;
end;
$$;

create function public.vehicles_force_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'oturum gerekli' using errcode = '28000';
  end if;
  if tg_op = 'INSERT' then
    new.user_id = auth.uid();
  else
    new.user_id = old.user_id;
  end if;
  return new;
end;
$$;

create function public.consents_force_actor()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'oturum gerekli' using errcode = '28000';
  end if;
  new.user_id = auth.uid();
  new.accepted_at = pg_catalog.now();
  return new;
end;
$$;

create function public.parking_spots_status_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'open' then
      raise exception 'işlem reddedildi' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.status is distinct from old.status and not (
    (old.status = 'open' and new.status in ('locked', 'closed', 'expired'))
    or (old.status = 'locked' and new.status in ('open', 'closed', 'expired'))
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  return new;
end;
$$;

create function public.reservations_status_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'active' then
      raise exception 'işlem reddedildi' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.status is distinct from old.status and not (
    old.status = 'active' and new.status in ('arrived', 'cancelled', 'expired')
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  return new;
end;
$$;

create function public.reservations_reject_own_spot()
returns trigger
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
begin
  if auth.uid() is not null and exists (
    select 1
    from public.spot_owners o
    where o.spot_id = new.spot_id
      and o.owner_id = new.user_id
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  declared_adult boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint profiles_display_name_chk check (
    display_name is null or char_length(display_name) between 2 and 40
  )
);

create table public.vehicles (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  vehicle_class public.vehicle_class not null,
  length_band public.length_band not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.parking_spots (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  status public.spot_status not null default 'open',
  geog extensions.geography(Point, 4326) not null,
  fill_eta_minutes smallint not null,
  vehicle_class public.vehicle_class not null,
  length_band public.length_band not null,
  accuracy_m double precision not null,
  expires_at timestamptz not null default (pg_catalog.now() + interval '30 minutes'),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint parking_spots_eta_chk check (fill_eta_minutes in (5, 10, 15)),
  constraint parking_spots_accuracy_chk check (accuracy_m >= 0 and accuracy_m <= 50),
  constraint parking_spots_window_chk check (
    expires_at > created_at
    and expires_at <= created_at + interval '30 minutes'
  ),
  constraint parking_spots_geog_chk check (
    extensions.st_y(geog::extensions.geometry) between -90 and 90
    and extensions.st_x(geog::extensions.geometry) between -180 and 180
  )
);

create table public.spot_owners (
  spot_id uuid primary key references public.parking_spots (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.spot_reports (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  spot_id uuid not null references public.parking_spots (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  kind public.report_kind not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint spot_reports_one_per_user unique (spot_id, reporter_id)
);

create table public.reservations (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  spot_id uuid not null references public.parking_spots (id) on delete cascade,
  status public.reservation_status not null default 'active',
  accuracy_m double precision,
  expires_at timestamptz not null default (pg_catalog.now() + interval '10 minutes'),
  arrived_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint reservations_window_chk check (
    expires_at > created_at
    and expires_at <= created_at + interval '10 minutes'
  ),
  constraint reservations_accuracy_chk check (
    accuracy_m is null or (accuracy_m >= 0 and accuracy_m <= 50)
  ),
  constraint reservations_arrived_chk check (
    (status = 'arrived' and arrived_at is not null)
    or (status <> 'arrived' and arrived_at is null)
  )
);

create table public.rewards (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  title text not null,
  token_cost integer not null,
  stock integer not null,
  active boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint rewards_title_chk check (char_length(title) between 2 and 80),
  constraint rewards_cost_chk check (token_cost > 0),
  constraint rewards_stock_chk check (stock >= 0)
);

create table public.reward_redemptions (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  reward_id uuid not null references public.rewards (id) on delete restrict,
  token_cost integer not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint reward_redemptions_cost_chk check (token_cost > 0)
);

create table public.token_ledger (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.ledger_kind not null,
  amount integer not null,
  spot_id uuid references public.parking_spots (id) on delete set null,
  reservation_id uuid references public.reservations (id) on delete set null,
  redemption_id uuid references public.reward_redemptions (id) on delete restrict,
  counterparty_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint token_ledger_amount_chk check (
    (kind = 'park_earn' and amount = 1)
    or (kind = 'share_earn' and amount = 2)
    or (kind = 'reward_spend' and amount <= -1)
    or (kind = 'reversal' and amount <> 0)
  )
);

create table public.reward_pairs (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_low uuid not null references public.profiles (id) on delete cascade,
  user_high uuid not null references public.profiles (id) on delete cascade,
  spot_id uuid not null references public.parking_spots (id) on delete cascade,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint reward_pairs_order_chk check (user_low < user_high)
);

create table public.user_roles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.audit_log (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint audit_log_action_chk check (
    action in (
      'spot_created',
      'spot_reported',
      'departure_started',
      'arrival_confirmed',
      'reward_redeemed',
      'spot_closed'
    )
  ),
  constraint audit_log_entity_chk check (char_length(entity) between 1 and 40)
);

create table public.consents (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  document_key text not null,
  document_version text not null,
  accepted_at timestamptz not null default pg_catalog.now(),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint consents_doc_chk check (
    document_key in ('aydinlatma', 'kullanim')
    and char_length(document_version) between 1 and 32
  )
);

create table public.idempotency_keys (
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  idem_key uuid not null,
  response jsonb not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  primary key (user_id, action, idem_key),
  constraint idempotency_keys_action_chk check (
    action in (
      'create_parking_spot',
      'report_spot',
      'start_departure',
      'confirm_arrival',
      'redeem_reward'
    )
  )
);

create table public.rpc_hits (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint rpc_hits_action_chk check (
    action in (
      'create_parking_spot',
      'report_spot',
      'start_departure',
      'confirm_arrival',
      'redeem_reward'
    )
  )
);

create table public.app_settings (
  id smallint primary key,
  demo_arrival_bypass boolean not null default false,
  constraint app_settings_singleton_chk check (id = 1)
);

create index vehicles_user_idx on public.vehicles (user_id);
create index parking_spots_geog_idx on public.parking_spots using gist (geog);
create index parking_spots_status_expires_idx on public.parking_spots (status, expires_at);
create index spot_owners_owner_idx on public.spot_owners (owner_id);
create index spot_reports_spot_idx on public.spot_reports (spot_id);
create index reservations_user_idx on public.reservations (user_id, created_at);
create unique index reservations_one_active_user
  on public.reservations (user_id)
  where status = 'active';
create unique index reservations_one_active_spot
  on public.reservations (spot_id)
  where status = 'active';
create index token_ledger_user_created_idx on public.token_ledger (user_id, created_at);
create unique index token_ledger_one_earn_per_spot
  on public.token_ledger (spot_id, kind)
  where spot_id is not null and kind in ('park_earn', 'share_earn');
create unique index token_ledger_one_redemption
  on public.token_ledger (redemption_id)
  where redemption_id is not null;
create index reward_pairs_window_idx on public.reward_pairs (user_low, user_high, created_at);
create index reward_redemptions_user_idx on public.reward_redemptions (user_id, created_at);
create index consents_user_idx on public.consents (user_id, created_at);
create index rpc_hits_window_idx on public.rpc_hits (user_id, action, created_at);
create index audit_log_created_idx on public.audit_log (created_at);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger profiles_lock_id
  before update on public.profiles
  for each row execute function public.profiles_lock_id();
create trigger profiles_reject_client_insert
  before insert on public.profiles
  for each row execute function public.reject_client_write();

create trigger vehicles_set_updated_at
  before update on public.vehicles
  for each row execute function public.set_updated_at();
create trigger vehicles_force_owner
  before insert or update on public.vehicles
  for each row execute function public.vehicles_force_owner();

create trigger parking_spots_set_updated_at
  before update on public.parking_spots
  for each row execute function public.set_updated_at();
create trigger parking_spots_status_guard
  before insert or update on public.parking_spots
  for each row execute function public.parking_spots_status_guard();
create trigger parking_spots_reject_client_write
  before insert or update or delete on public.parking_spots
  for each row execute function public.reject_client_write();

create trigger spot_owners_set_updated_at
  before update on public.spot_owners
  for each row execute function public.set_updated_at();
create trigger spot_owners_reject_client_write
  before insert or update or delete on public.spot_owners
  for each row execute function public.reject_client_write();

create trigger spot_reports_reject_client_write
  before insert or update or delete on public.spot_reports
  for each row execute function public.reject_client_write();
create trigger spot_reports_block_mutation
  before update or delete on public.spot_reports
  for each row execute function public.block_mutation();

create trigger reservations_set_updated_at
  before update on public.reservations
  for each row execute function public.set_updated_at();
create trigger reservations_status_guard
  before insert or update on public.reservations
  for each row execute function public.reservations_status_guard();
create trigger reservations_reject_own_spot
  before insert on public.reservations
  for each row execute function public.reservations_reject_own_spot();
create trigger reservations_reject_client_write
  before insert or update or delete on public.reservations
  for each row execute function public.reject_client_write();

create trigger rewards_set_updated_at
  before update on public.rewards
  for each row execute function public.set_updated_at();
create trigger rewards_reject_client_write
  before insert or update or delete on public.rewards
  for each row execute function public.reject_client_write();

create trigger reward_redemptions_reject_client_write
  before insert or update or delete on public.reward_redemptions
  for each row execute function public.reject_client_write();
create trigger reward_redemptions_block_mutation
  before update or delete on public.reward_redemptions
  for each row execute function public.block_mutation();

create trigger token_ledger_reject_client_insert
  before insert on public.token_ledger
  for each row execute function public.reject_client_write();
create trigger token_ledger_block_mutation
  before update or delete on public.token_ledger
  for each row execute function public.block_mutation();

create trigger reward_pairs_reject_client_write
  before insert or update or delete on public.reward_pairs
  for each row execute function public.reject_client_write();
create trigger reward_pairs_block_mutation
  before update or delete on public.reward_pairs
  for each row execute function public.block_mutation();

create trigger user_roles_set_updated_at
  before update on public.user_roles
  for each row execute function public.set_updated_at();
create trigger user_roles_reject_client_write
  before insert or update or delete on public.user_roles
  for each row execute function public.reject_client_write();

create trigger audit_log_reject_client_write
  before insert or update or delete on public.audit_log
  for each row execute function public.reject_client_write();
create trigger audit_log_block_mutation
  before update or delete on public.audit_log
  for each row execute function public.block_mutation();

create trigger consents_force_actor
  before insert on public.consents
  for each row execute function public.consents_force_actor();
create trigger consents_block_mutation
  before update or delete on public.consents
  for each row execute function public.block_mutation();

create trigger idempotency_keys_reject_client_write
  before insert or update or delete on public.idempotency_keys
  for each row execute function public.reject_client_write();
create trigger idempotency_keys_block_mutation
  before update or delete on public.idempotency_keys
  for each row execute function public.block_mutation();

create trigger rpc_hits_reject_client_write
  before insert or update or delete on public.rpc_hits
  for each row execute function public.reject_client_write();
create trigger rpc_hits_block_mutation
  before update or delete on public.rpc_hits
  for each row execute function public.block_mutation();

create trigger app_settings_reject_client_write
  before insert or update or delete on public.app_settings
  for each row execute function public.reject_client_write();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_spot_owner(p_spot_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1
    from public.spot_owners o
    where o.spot_id = p_spot_id
      and o.owner_id = auth.uid()
  );
$$;

alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.vehicles enable row level security;
alter table public.vehicles force row level security;
alter table public.parking_spots enable row level security;
alter table public.parking_spots force row level security;
alter table public.spot_owners enable row level security;
alter table public.spot_owners force row level security;
alter table public.spot_reports enable row level security;
alter table public.spot_reports force row level security;
alter table public.reservations enable row level security;
alter table public.reservations force row level security;
alter table public.rewards enable row level security;
alter table public.rewards force row level security;
alter table public.reward_redemptions enable row level security;
alter table public.reward_redemptions force row level security;
alter table public.token_ledger enable row level security;
alter table public.token_ledger force row level security;
alter table public.reward_pairs enable row level security;
alter table public.reward_pairs force row level security;
alter table public.user_roles enable row level security;
alter table public.user_roles force row level security;
alter table public.audit_log enable row level security;
alter table public.audit_log force row level security;
alter table public.consents enable row level security;
alter table public.consents force row level security;
alter table public.idempotency_keys enable row level security;
alter table public.idempotency_keys force row level security;
alter table public.rpc_hits enable row level security;
alter table public.rpc_hits force row level security;
alter table public.app_settings enable row level security;
alter table public.app_settings force row level security;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = auth.uid());
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy vehicles_select_own on public.vehicles
  for select to authenticated
  using (user_id = auth.uid());
create policy vehicles_insert_own on public.vehicles
  for insert to authenticated
  with check (user_id = auth.uid());
create policy vehicles_update_own on public.vehicles
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
create policy vehicles_delete_own on public.vehicles
  for delete to authenticated
  using (user_id = auth.uid());

create policy parking_spots_select_public_or_own on public.parking_spots
  for select to anon, authenticated
  using (
    (
      status in ('open', 'locked')
      and expires_at > pg_catalog.now()
    )
    or public.is_spot_owner(id)
  );

create policy spot_owners_select_own on public.spot_owners
  for select to authenticated
  using (owner_id = auth.uid());

create policy spot_reports_select_own on public.spot_reports
  for select to authenticated
  using (reporter_id = auth.uid());

create policy reservations_select_own on public.reservations
  for select to authenticated
  using (user_id = auth.uid());

create policy rewards_select_active on public.rewards
  for select to anon, authenticated
  using (active = true);

create policy reward_redemptions_select_own on public.reward_redemptions
  for select to authenticated
  using (user_id = auth.uid());

create policy token_ledger_select_own on public.token_ledger
  for select to authenticated
  using (user_id = auth.uid());

create policy user_roles_select_own on public.user_roles
  for select to authenticated
  using (user_id = auth.uid());

create policy consents_select_own on public.consents
  for select to authenticated
  using (user_id = auth.uid());
create policy consents_insert_own on public.consents
  for insert to authenticated
  with check (user_id = auth.uid());

revoke all on table public.profiles from public, anon, authenticated;
revoke all on table public.vehicles from public, anon, authenticated;
revoke all on table public.parking_spots from public, anon, authenticated;
revoke all on table public.spot_owners from public, anon, authenticated;
revoke all on table public.spot_reports from public, anon, authenticated;
revoke all on table public.reservations from public, anon, authenticated;
revoke all on table public.rewards from public, anon, authenticated;
revoke all on table public.reward_redemptions from public, anon, authenticated;
revoke all on table public.token_ledger from public, anon, authenticated;
revoke all on table public.reward_pairs from public, anon, authenticated;
revoke all on table public.user_roles from public, anon, authenticated;
revoke all on table public.audit_log from public, anon, authenticated;
revoke all on table public.consents from public, anon, authenticated;
revoke all on table public.idempotency_keys from public, anon, authenticated;
revoke all on table public.rpc_hits from public, anon, authenticated;
revoke all on table public.app_settings from public, anon, authenticated;

grant select on table public.profiles to authenticated;
grant update (display_name, declared_adult, updated_at) on table public.profiles to authenticated;

grant select, delete on table public.vehicles to authenticated;
grant insert (user_id, vehicle_class, length_band),
  update (vehicle_class, length_band, updated_at)
  on table public.vehicles to authenticated;

grant select on table public.parking_spots to anon, authenticated;
grant select on table public.spot_owners to authenticated;
grant select on table public.spot_reports to authenticated;
grant select on table public.reservations to authenticated;
grant select on table public.rewards to anon, authenticated;
grant select on table public.reward_redemptions to authenticated;
grant select on table public.token_ledger to authenticated;
grant select on table public.user_roles to authenticated;
grant select on table public.consents to authenticated;
grant insert (user_id, document_key, document_version, accepted_at)
  on table public.consents to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('spot-photos', 'spot-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('public-assets', 'public-assets', true, 1048576, array['image/png', 'image/webp']);

create policy spot_photos_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'spot-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy spot_photos_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'spot-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and cardinality(storage.foldername(name)) = 1
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );
create policy spot_photos_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'spot-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy public_assets_select on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'public-assets');

create function public.sweep_due()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer := 0;
  v_n integer := 0;
begin
  update public.reservations
  set status = 'expired'
  where status = 'active'
    and expires_at <= pg_catalog.now();
  get diagnostics v_n = row_count;
  v_count := v_count + v_n;

  update public.parking_spots as s
  set status = 'open'
  where s.status = 'locked'
    and s.expires_at > pg_catalog.now()
    and not exists (
      select 1
      from public.reservations as r
      where r.spot_id = s.id
        and r.status = 'active'
    );

  update public.parking_spots
  set status = 'expired'
  where status in ('open', 'locked')
    and expires_at <= pg_catalog.now();
  get diagnostics v_n = row_count;
  v_count := v_count + v_n;
  return v_count;
end;
$$;

create function public.expire_due_spots()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null or auth.role() in ('anon', 'authenticated') then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  return public.sweep_due();
end;
$$;

create function public.rpc_begin(
  p_action text,
  p_key uuid,
  p_limit integer,
  p_window_seconds integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_existing jsonb;
begin
  if v_uid is null then
    raise exception 'oturum gerekli' using errcode = '28000';
  end if;
  if p_key is null or p_limit < 1 or p_window_seconds < 1 then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  if not exists (
    select 1
    from public.profiles as p
    where p.id = v_uid
      and p.declared_adult
  ) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('user:' || v_uid::text, 0::bigint)
  );

  select k.response
  into v_existing
  from public.idempotency_keys as k
  where k.user_id = v_uid
    and k.action = p_action
    and k.idem_key = p_key;
  if found then
    return v_existing;
  end if;

  insert into public.rpc_hits (user_id, action) values (v_uid, p_action);
  if (
    select count(*)
    from public.rpc_hits as h
    where h.user_id = v_uid
      and h.action = p_action
      and h.created_at > pg_catalog.now() - pg_catalog.make_interval(secs => p_window_seconds)
  ) > p_limit then
    raise exception 'istek sınırı aşıldı' using errcode = '53400';
  end if;
  return null;
end;
$$;

create function public.rpc_finish(p_action text, p_key uuid, p_response jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or p_key is null or p_response is null then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  insert into public.idempotency_keys (user_id, action, idem_key, response)
  values (v_uid, p_action, p_key, p_response);
  return p_response;
end;
$$;

create function public.create_parking_spot(
  p_idempotency_key uuid,
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m double precision,
  p_fill_eta_minutes smallint,
  p_vehicle_class public.vehicle_class,
  p_length_band public.length_band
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

  if p_lat is null or p_lat < -90 or p_lat > 90
    or p_lng is null or p_lng < -180 or p_lng > 180
    or p_accuracy_m is null or p_accuracy_m < 0 or p_accuracy_m > 50
    or p_fill_eta_minutes not in (5, 10, 15) then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  select count(*)
  into v_count
  from public.spot_owners as o
  join public.parking_spots as s on s.id = o.spot_id
  where o.owner_id = v_uid
    and s.created_at > pg_catalog.now() - interval '1 day';
  if v_count >= 5 then
    raise exception 'işlem reddedildi' using errcode = '42501';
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
  insert into public.spot_owners (spot_id, owner_id) values (v_spot, v_uid);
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

create function public.report_spot(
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

  select count(distinct r.reporter_id)
  into v_count
  from public.spot_reports as r
  join public.profiles as p on p.id = r.reporter_id
  where r.spot_id = p_spot_id
    and p.declared_adult;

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
    -- kendi ilanini kilitleyemez
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.reservations as r
    where r.user_id = v_uid
      and r.status = 'active'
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

  v_lock_until := least(pg_catalog.now() + interval '10 minutes', v_expires);
  insert into public.reservations (id, user_id, spot_id, status, expires_at)
  values (v_reservation, v_uid, p_spot_id, 'active', v_lock_until);
  update public.parking_spots
  set status = 'locked'
  where id = p_spot_id
    and status = 'open';
  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'departure_started', 'reservations', v_reservation);

  return public.rpc_finish(
    'start_departure',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true, 'reservation_id', v_reservation)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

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
  v_low uuid;
  v_high uuid;
  v_bypass boolean := false;
  v_earned integer;
begin
  v_replay := public.rpc_begin('confirm_arrival', p_idempotency_key, 20, 3600);
  if v_replay is not null then
    return v_replay;
  end if;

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
        150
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

create function public.redeem_reward(p_idempotency_key uuid, p_reward_id uuid)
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
begin
  v_replay := public.rpc_begin('redeem_reward', p_idempotency_key, 10, 3600);
  if v_replay is not null then
    return v_replay;
  end if;

  select r.token_cost
  into v_cost
  from public.rewards as r
  where r.id = p_reward_id
    and r.active
    and r.stock > 0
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
  insert into public.token_ledger (user_id, kind, amount, redemption_id)
  values (v_uid, 'reward_spend', -v_cost, v_redemption);
  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'reward_redeemed', 'reward_redemptions', v_redemption);

  v_code := 'DEMO-' || upper(substr(replace(v_redemption::text, '-', ''), 1, 8));
  return public.rpc_finish(
    'redeem_reward',
    p_idempotency_key,
    pg_catalog.jsonb_build_object('ok', true, 'redemption_id', v_redemption, 'demo_code', v_code)
  );
exception
  when unique_violation or check_violation or exclusion_violation or foreign_key_violation then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

do $$
declare
  r record;
begin
  for r in
    select p.proname, pg_get_function_identity_arguments(p.oid) as args
    from pg_proc as p
    join pg_namespace as n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'set_updated_at',
        'reject_client_write',
        'block_mutation',
        'profiles_lock_id',
        'vehicles_force_owner',
        'consents_force_actor',
        'parking_spots_status_guard',
        'reservations_status_guard',
        'reservations_reject_own_spot',
        'handle_new_user',
        'is_spot_owner',
        'sweep_due',
        'expire_due_spots',
        'rpc_begin',
        'rpc_finish',
        'create_parking_spot',
        'report_spot',
        'start_departure',
        'confirm_arrival',
        'redeem_reward'
      )
  loop
    execute format(
      'revoke all on function public.%I(%s) from public, anon, authenticated',
      r.proname,
      r.args
    );
  end loop;
end;
$$;

grant execute on function public.set_updated_at() to authenticated;
grant execute on function public.reject_client_write() to anon, authenticated;
grant execute on function public.block_mutation() to anon, authenticated;
grant execute on function public.profiles_lock_id() to authenticated;
grant execute on function public.vehicles_force_owner() to authenticated;
grant execute on function public.consents_force_actor() to authenticated;
grant execute on function public.parking_spots_status_guard() to authenticated;
grant execute on function public.reservations_status_guard() to authenticated;
grant execute on function public.reservations_reject_own_spot() to authenticated;
grant execute on function public.is_spot_owner(uuid) to anon, authenticated;
grant execute on function public.create_parking_spot(uuid, double precision, double precision, double precision, smallint, public.vehicle_class, public.length_band) to authenticated;
grant execute on function public.report_spot(uuid, uuid, public.report_kind) to authenticated;
grant execute on function public.start_departure(uuid, uuid) to authenticated;
grant execute on function public.confirm_arrival(uuid, uuid, double precision, double precision, double precision) to authenticated;
grant execute on function public.redeem_reward(uuid, uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant execute on function public.handle_new_user() to supabase_auth_admin;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.expire_due_spots() to service_role;
  end if;
end;
$$;

insert into public.app_settings (id, demo_arrival_bypass)
values (1, false);
