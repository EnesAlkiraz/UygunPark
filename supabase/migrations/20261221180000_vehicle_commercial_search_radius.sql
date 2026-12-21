-- Ticari araç sınıfı, 10 km arama yarıçapı ve parking_spots realtime.

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_enum as e
    join pg_catalog.pg_type as t on t.oid = e.enumtypid
    join pg_catalog.pg_namespace as n on n.oid = t.typnamespace
    where n.nspname = 'public'
      and t.typname = 'vehicle_class'
      and e.enumlabel = 'commercial'
  ) then
    alter type public.vehicle_class add value 'commercial';
  end if;
end;
$$;

-- Eski profil eşlemesi ticari aracı motorcycle olarak yazıyordu.
-- Paylaşım ekranı motosikleti ayrı seçtiği için yalnızca vehicles satırları taşınır.
update public.vehicles
set vehicle_class = 'commercial'
where vehicle_class = 'motorcycle';

drop function if exists public.search_open_parking_spots(
  public.vehicle_class,
  double precision,
  double precision,
  double precision,
  double precision,
  double precision,
  double precision,
  double precision,
  int,
  int
);

create function public.search_open_parking_spots(
  p_vehicle_class public.vehicle_class,
  p_south double precision,
  p_west double precision,
  p_north double precision,
  p_east double precision,
  p_center_lat double precision,
  p_center_lng double precision,
  p_radius_m double precision default 10000,
  p_limit int default 20,
  p_offset int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
  v_limit int := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
  v_radius double precision := least(greatest(coalesce(p_radius_m, 10000), 100), 10000);
  v_center extensions.geography;
begin
  if auth.uid() is null then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  v_center := extensions.st_setsrid(
    extensions.st_makepoint(p_center_lng, p_center_lat),
    4326
  )::extensions.geography;

  return (
    select pg_catalog.jsonb_build_object(
      'server_now', v_now,
      'spots',
      coalesce(
        (
          select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(row_data))
          from (
            select
              s.id,
              extensions.st_y(s.geog::extensions.geometry) as lat,
              extensions.st_x(s.geog::extensions.geometry) as lng,
              s.fill_eta_minutes,
              s.vehicle_class,
              s.length_band,
              s.accuracy_m,
              s.created_at,
              s.updated_at,
              o.owner_id,
              o.photo_path
            from public.parking_spots as s
            inner join public.spot_owners as o on o.spot_id = s.id
            where s.status = 'open'
              and s.expires_at > v_now
              and s.vehicle_class = p_vehicle_class
              and extensions.st_y(s.geog::extensions.geometry) between p_south and p_north
              and extensions.st_x(s.geog::extensions.geometry) between p_west and p_east
              and extensions.st_dwithin(s.geog, v_center, v_radius)
            order by extensions.st_distance(s.geog, v_center) asc
            limit v_limit
            offset v_offset
          ) as row_data
        ),
        '[]'::jsonb
      )
    )
  );
exception
  when check_violation or numeric_value_out_of_range then
    raise exception 'işlem reddedildi' using errcode = '42501';
end;
$$;

revoke all on function public.search_open_parking_spots(
  public.vehicle_class,
  double precision,
  double precision,
  double precision,
  double precision,
  double precision,
  double precision,
  double precision,
  int,
  int
) from public, anon, authenticated;

grant execute on function public.search_open_parking_spots(
  public.vehicle_class,
  double precision,
  double precision,
  double precision,
  double precision,
  double precision,
  double precision,
  double precision,
  int,
  int
) to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.parking_spots;
exception
  when duplicate_object then
    null;
end;
$$;
