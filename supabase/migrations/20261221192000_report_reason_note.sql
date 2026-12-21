-- Bildirim nedeni ve notu report_spot ile saklanır. İstemci tabloya yazamaz.

alter table public.spot_reports
  add column if not exists reason text,
  add column if not exists note text;

alter table public.spot_reports drop constraint if exists spot_reports_reason_chk;
alter table public.spot_reports
  add constraint spot_reports_reason_chk check (
    reason is null
    or reason in ('gone', 'wrong_place', 'privacy', 'other')
  );

alter table public.spot_reports drop constraint if exists spot_reports_note_chk;
alter table public.spot_reports
  add constraint spot_reports_note_chk check (
    note is null
    or pg_catalog.char_length(note) <= 280
  );

revoke execute on function public.report_spot(uuid, uuid, public.report_kind) from authenticated;
drop function if exists public.report_spot(uuid, uuid, public.report_kind);

create function public.report_spot(
  p_idempotency_key uuid,
  p_spot_id uuid,
  p_kind public.report_kind,
  p_reason text default null,
  p_note text default null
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
  v_reason text := nullif(pg_catalog.btrim(coalesce(p_reason, '')), '');
  v_note text := nullif(pg_catalog.btrim(coalesce(p_note, '')), '');
begin
  if v_uid is null then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

  if v_reason is not null and v_reason not in ('gone', 'wrong_place', 'privacy', 'other') then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;
  if v_note is not null and pg_catalog.char_length(v_note) > 280 then
    raise exception 'işlem reddedildi' using errcode = '42501';
  end if;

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

  insert into public.spot_reports (spot_id, reporter_id, kind, reason, note)
  values (p_spot_id, v_uid, p_kind, v_reason, v_note)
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

revoke all on function public.report_spot(uuid, uuid, public.report_kind, text, text) from public, anon;
grant execute on function public.report_spot(uuid, uuid, public.report_kind, text, text) to authenticated;
