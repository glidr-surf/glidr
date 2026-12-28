create table shelf_lists (
  id boolean primary key default true check (id),
  version text not null,
  boards json not null,
  fins json not null
);
alter table shelf_lists enable row level security;
revoke all on shelf_lists from public, anon, authenticated;
grant select on shelf_lists to anon, authenticated, service_role;
create policy "shelf: anyone reads" on shelf_lists for select using (true);

create function build_shelf() returns void
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('shelf', 3));
  with board_rows as (
    select jsonb_strip_nulls(jsonb_build_object(
      'id', b.id, 'name', b.name, 'shaper_id', b.shaper_id, 'shaper', s.name, 'type', b.type,
      'length', b.length, 'width', b.width, 'thickness', b.thickness, 'volume', b.volume, 'stock_sizes', b.stock_sizes,
      'opinion_count', 0, 'image_id', i.id, 'image_path', i.path, 'image_ink', i.ink
    )) as row, i.ink, b.name, b.id
    from boards b join shapers s on s.id = b.shaper_id
    left join (
      select distinct on (owner_id) owner_id, id, path, ink from images where owner_type = 'board' and uploaded_by is null
      order by owner_id, ink is null, position, created_at, id
    ) i on i.owner_id = b.id
    where b.status = 'approved'
  ), fin_rows as (
    select jsonb_strip_nulls(jsonb_build_object(
      'id', f.id, 'maker', f.maker, 'name', f.name, 'setups', f.setups, 'systems', f.systems, 'sizes', f.sizes,
      'opinion_count', 0, 'rider_count', 0, 'image_id', i.id, 'image_path', i.path
    )) as row, f.id
    from fins f left join (
      select distinct on (owner_id) owner_id, id, path from images where owner_type = 'fin' and uploaded_by is null
      order by owner_id, position, created_at, id
    ) i on i.owner_id = f.id
    where f.status = 'approved'
  ), lists as materialized (
    select (select coalesce(jsonb_agg(row order by ink nulls last, name, id), '[]') from board_rows)::text as boards,
      (select coalesce(jsonb_agg(row order by id), '[]') from fin_rows)::text as fins
  )
  insert into shelf_lists (version, boards, fins) select md5(boards || fins), boards::json, fins::json from lists
  on conflict (id) do update set version = excluded.version, boards = excluded.boards, fins = excluded.fins
  where shelf_lists.version <> excluded.version;
end;
$$;

create function listing_changed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('glidr.shelf_built', true) = txid_current()::text then return null; end if;
  if tg_table_name = 'images' then
    if coalesce(new.owner_type, '') not in ('board', 'fin') and coalesce(old.owner_type, '') not in ('board', 'fin') then return null; end if;
  elsif coalesce(new.status, '') <> 'approved' and coalesce(old.status, '') <> 'approved' then return null;
  end if;
  perform build_shelf();
  perform set_config('glidr.shelf_built', txid_current()::text, true);
  return null;
end;
$$;
revoke all on function build_shelf(), listing_changed() from public, anon, authenticated;

create constraint trigger shelf_boards after insert or update or delete on boards deferrable initially deferred for each row execute function listing_changed();
create constraint trigger shelf_shapers after insert or update or delete on shapers deferrable initially deferred for each row execute function listing_changed();
create constraint trigger shelf_fins after insert or update or delete on fins deferrable initially deferred for each row execute function listing_changed();
create constraint trigger shelf_images after insert or update or delete on images deferrable initially deferred for each row execute function listing_changed();
select build_shelf();

create function shelf_scores() returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object('boards', (
    select coalesce(jsonb_object_agg(id, jsonb_build_object('avg_rating', avg_rating, 'opinion_count', opinion_count, 'controversy', controversy)
      || case when image_by is null then '{}' else jsonb_build_object('image_id', image_id, 'image_path', image_path, 'image_ink', image_ink, 'image_by', image_by, 'image_by_name', image_by_name) end), '{}')
    from board_list where id in (select board_id from opinions) and not pending and opinion_count > 0
  ), 'fins', (
    select coalesce(jsonb_object_agg(id, jsonb_build_object('avg_rating', avg_rating, 'opinion_count', opinion_count, 'rider_count', rider_count)), '{}')
    from fin_list where not pending and (opinion_count > 0 or rider_count > 0)
  ))
$$;

drop function shelf(text, boolean);
create function shelf(p_known text default '', p_pending boolean default false) returns json
language sql stable security invoker set search_path = public as $$
  select ('{' || case when version = p_known then '' else '"boards":' || boards::text || ',"fins":' || fins::text || ',' end
    || '"version":' || to_json(version)::text || ',"scores":' || shelf_scores()::text
    || case when p_pending and auth.uid() is not null then ',"pending":' || (jsonb_build_object(
      'boards', (select coalesce(jsonb_agg(to_jsonb(b) order by b.name, b.id), '[]') from board_list b
        where b.id in (select id from boards where status = 'pending' and submitted_by = auth.uid()) and pending),
      'fins', (select coalesce(jsonb_agg(to_jsonb(f) order by f.id), '[]') from fin_list f
        where f.id in (select id from fins where status = 'pending' and submitted_by = auth.uid()) and pending)
    ))::text else '' end || '}')::json
  from shelf_lists
$$;

create or replace function catalogue(p_known text default '') returns jsonb
language sql stable security invoker set search_path = public as $$
  with live as materialized (select shelf_scores() as scores),
  versioned as materialized (select md5(version || scores::text) as version, scores, boards, fins from shelf_lists, live),
  lists as (
    select version, (
      select coalesce(jsonb_agg(rated order by (rated ->> 'opinion_count')::int desc, (rated ->> 'avg_rating')::numeric desc nulls last, place), '[]')
      from jsonb_array_elements(boards::jsonb) with ordinality listed (row, place),
        lateral (select jsonb_strip_nulls(row || coalesce(scores -> 'boards' -> (row ->> 'id'), '{}')) as rated) r
    ) as boards, (
      select coalesce(jsonb_agg(rated order by (rated ->> 'opinion_count')::int desc, (rated ->> 'rider_count')::int desc, (rated ->> 'avg_rating')::numeric desc nulls last, place), '[]')
      from jsonb_array_elements(fins::jsonb) with ordinality listed (row, place),
        lateral (select jsonb_strip_nulls(row || coalesce(scores -> 'fins' -> (row ->> 'id'), '{}')) as rated) r
    ) as fins
    from versioned where version is distinct from p_known
  )
  select coalesce((select jsonb_build_object('version', version, 'boards', boards, 'fins', fins) from lists), (select jsonb_build_object('version', version) from versioned))
$$;
