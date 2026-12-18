-- Harita araması: açık ilanları sınırlı kutu içinde döndürür (sunucu zamanı ile).

create function public.search_open_parking_spots(
  p_vehicle_class public.vehicle_class,
  p_south double precision,
  p_west double precision,
  p_north double precision,
  p_east double precision,
  p_center_lat double precision,
  p_center_lng double precision,
  p_radius_m double precision default 4000,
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
  v_radius double precision := least(greatest(coalesce(p_radius_m, 4000), 100), 8000);
begin
  if auth.uid() is null then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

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
              and extensions.st_dwithin(
                s.geog,
                extensions.st_setsrid(
                  extensions.st_makepoint(p_center_lng, p_center_lat),
                  4326
                )::extensions.geography,
                v_radius
              )
            limit v_limit + greatest(coalesce(p_offset, 0), 0)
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