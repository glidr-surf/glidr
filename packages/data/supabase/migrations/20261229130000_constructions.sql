alter table boards add column constructions text[];

create unique index one_construction_per_opinion on opinion_tags (opinion_id) where tag_type = 'construction';
alter table opinion_tags add constraint construction_label check (
  tag_type <> 'construction' or (length(value) between 1 and 60 and value !~ '(^[[:space:]]|[[:space:]]$|[[:cntrl:]])')
);

create or replace view board_list with (security_invoker = true) as
select b.id, b.name, b.shaper_id, s.name as shaper, b.type,
  b.length, b.width, b.thickness, b.volume, b.stock_sizes, b.source_url, b.verdict,
  st.avg_rating, coalesce(st.opinion_count, 0) as opinion_count, st.buy_again_percent, st.top_vibe_tag,
  i.id as image_id, i.path as image_path,
  search_text(b.name || ' ' || s.name) || ' ' || replace(search_text(b.name || s.name), ' ', '') as search,
  i.ink as image_ink, i.uploaded_by as image_by, p.username as image_by_name, c.controversy, b.status = 'pending' as pending, b.constructions
from boards b join shapers s on s.id = b.shaper_id
left join board_stats st on st.board_id = b.id
left join (
  select o.board_id, nullif(round(stddev_pop(os.value) * count(*) / (count(*) + 2), 3), 0) as controversy
  from opinions o join opinion_scores os on os.opinion_id = o.id and os.criterion = 'overall_rating'
  group by o.board_id
) c on c.board_id = b.id
left join (
  select distinct on (o.board_id) o.board_id, im.id, im.path, im.ink, im.uploaded_by
  from images im join opinions o on o.id = im.owner_id where im.owner_type = 'opinion' order by o.board_id, im.ink is null, im.position, im.created_at, im.id
) theirs on theirs.board_id = b.id
left join lateral (
  select id, path, ink, uploaded_by from images where owner_type = 'board' and owner_id = b.id order by ink is null, position, created_at, id limit 1
) official on true
left join lateral (
  select id, path, ink, uploaded_by from (values
    (1, official.id, official.path, official.ink, official.uploaded_by), (2, theirs.id, theirs.path, theirs.ink, theirs.uploaded_by)
  ) photos (place, id, path, ink, uploaded_by) where id is not null order by ink is null, place limit 1
) i on b.status = 'approved'
left join profiles p on p.id = i.uploaded_by
where b.status = 'approved' or b.status = 'pending' and b.submitted_by = (select auth.uid());

create or replace function build_shelf() returns void
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('shelf', 3));
  with board_rows as (
    select jsonb_strip_nulls(jsonb_build_object(
      'id', b.id, 'name', b.name, 'shaper_id', b.shaper_id, 'shaper', s.name, 'type', b.type,
      'length', b.length, 'width', b.width, 'thickness', b.thickness, 'volume', b.volume, 'stock_sizes', b.stock_sizes,
      'constructions', b.constructions,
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

create or replace function save_opinion(p_board_id uuid, p_text text, p_scores jsonb, p_tags jsonb, p_keep_rest boolean default false, p_owned text default null) returns uuid
language plpgsql security invoker set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into opinions (board_id, user_id, text, owned)
  values (p_board_id, auth.uid(), p_text, coalesce(p_owned, 'now'))
  on conflict (board_id, user_id) do update set
    text = case when p_keep_rest then coalesce(excluded.text, opinions.text) else excluded.text end,
    owned = p_owned
  returning id into v_id;

  delete from opinion_scores where opinion_id = v_id and (not p_keep_rest or p_scores ? criterion);
  insert into opinion_scores (opinion_id, criterion, value)
  select v_id, key, value::numeric from jsonb_each_text(p_scores);

  delete from opinion_tags where opinion_id = v_id and (
    jsonb_array_length(coalesce(p_tags -> tag_type, '[]')) > 0
    or not p_keep_rest and (tag_type not in ('fin', 'construction') or p_tags ? tag_type)
  );
  insert into opinion_tags (opinion_id, tag_type, value)
  select v_id, t.key, v.value from jsonb_each(p_tags) t, jsonb_array_elements_text(t.value) v;
  return v_id;
end;
$$;
