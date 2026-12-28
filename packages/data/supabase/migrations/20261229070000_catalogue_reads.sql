create or replace view board_list with (security_invoker = true) as
select b.id, b.name, b.shaper_id, s.name as shaper, b.type,
  b.length, b.width, b.thickness, b.volume, b.stock_sizes, b.source_url, b.verdict,
  st.avg_rating, coalesce(st.opinion_count, 0) as opinion_count, st.buy_again_percent, st.top_vibe_tag,
  i.id as image_id, i.path as image_path,
  search_text(b.name || ' ' || s.name) || ' ' || replace(search_text(b.name || s.name), ' ', '') as search,
  i.ink as image_ink, i.uploaded_by as image_by, p.username as image_by_name, c.controversy, b.status = 'pending' as pending
from boards b join shapers s on s.id = b.shaper_id
left join board_stats st on st.board_id = b.id
left join (
  select o.board_id, nullif(round(stddev_pop(os.value) * count(*) / (count(*) + 2), 3), 0) as controversy
  from opinions o join opinion_scores os on os.opinion_id = o.id and os.criterion = 'overall_rating'
  group by o.board_id
) c on c.board_id = b.id
left join (
  select distinct on (board_id) board_id, id, path, ink, uploaded_by from (
    select owner_id as board_id, id, path, ink, uploaded_by, owner_type, position, created_at from images where owner_type = 'board'
    union all
    select o.board_id, im.id, im.path, im.ink, im.uploaded_by, im.owner_type, im.position, im.created_at
    from opinions o join images im on im.owner_type = 'opinion' and im.owner_id = o.id
  ) photos order by board_id, ink is null, owner_type, position, created_at, id
) i on b.status = 'approved' and i.board_id = b.id
left join profiles p on p.id = i.uploaded_by
where b.status = 'approved' or b.status = 'pending' and b.submitted_by = (select auth.uid());
