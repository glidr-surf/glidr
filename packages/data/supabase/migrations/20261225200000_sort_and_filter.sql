create or replace view board_list with (security_invoker = true) as
select
  b.id, b.name, b.shaper_id, s.name as shaper, b.type,
  b.length, b.width, b.thickness, b.volume, b.stock_sizes, b.source_url, b.verdict,
  st.avg_rating, coalesce(st.opinion_count, 0) as opinion_count, st.buy_again_percent, st.top_vibe_tag,
  i.id as image_id, i.path as image_path,
  search_text(b.name || ' ' || s.name) || ' ' || replace(search_text(b.name || s.name), ' ', '') as search,
  i.ink as image_ink, i.uploaded_by as image_by, p.username as image_by_name,
  c.controversy
from boards b
join shapers s on s.id = b.shaper_id
left join lateral (select * from board_stats where board_id = b.id offset 0) st on true
left join lateral (
  select nullif(round(stddev_pop(os.value) * count(*) / (count(*) + 2), 3), 0) as controversy
  from opinions o join opinion_scores os on os.opinion_id = o.id and os.criterion = 'overall_rating'
  where o.board_id = b.id
) c on true
left join lateral (
  select * from (
    select id, path, ink, uploaded_by, owner_type, position, created_at from images
    where owner_type = 'board' and owner_id = b.id
    union all
    select im.id, im.path, im.ink, im.uploaded_by, im.owner_type, im.position, im.created_at
    from opinions o join images im on im.owner_type = 'opinion' and im.owner_id = o.id
    where o.board_id = b.id
  ) photos
  order by ink is null, owner_type, position, created_at limit 1
) i on true
left join profiles p on p.id = i.uploaded_by
where b.status = 'approved';

create function measures(p_value text, p_range numrange) returns boolean
language sql immutable
as $$
  select p_range = '(,)' or round(p_value::numeric * 16) / 16 <@ p_range
$$;

drop function find_boards(text);

create function find_boards(
  p_search text default '',
  p_length numrange default '(,)',
  p_width numrange default '(,)',
  p_thickness numrange default '(,)',
  p_volume numrange default '(,)'
) returns setof board_list
language sql stable set search_path = public
as $$
  select * from board_list b
  where not exists (
    select 1 from unnest(string_to_array(search_text(normalize(p_search, NFC)), ' ')) word
    where word <> '' and b.search not like '%' || word || '%'
  )
  and exists (
    select 1 from jsonb_array_elements(
      coalesce(nullif(b.stock_sizes, '[]'), jsonb_build_array(jsonb_build_array(b.length, b.width, b.thickness, b.volume)))
    ) size
    where measures(size ->> 0, p_length) and measures(size ->> 1, p_width)
      and measures(size ->> 2, p_thickness) and measures(size ->> 3, p_volume)
  )
$$;
