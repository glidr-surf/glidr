create index boards_by_type on boards (type, id) where status = 'approved';

create or replace view board_stats with (security_invoker = true) as
select o.board_id,
  round(avg(os.value), 1) as avg_rating,
  count(*)::int as opinion_count,
  round(100.0 * count(*) filter (where ba.value = 1) / nullif(count(ba.value), 0), 0) as buy_again_percent,
  (
    select ot.value from opinions o2 join opinion_tags ot on ot.opinion_id = o2.id and ot.tag_type = 'vibe_tag'
    where o2.board_id = o.board_id group by ot.value order by count(*) desc, ot.value limit 1
  ) as top_vibe_tag
from opinions o
left join opinion_scores os on os.opinion_id = o.id and os.criterion = 'overall_rating'
left join opinion_scores ba on ba.opinion_id = o.id and ba.criterion = 'buy_again'
group by o.board_id;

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

create function is_pictured(p_board_id uuid) returns boolean
language sql stable security invoker set search_path = public as $$
  select exists (select from images where owner_type = 'board' and owner_id = p_board_id and ink is not null)
    or exists (select from opinions o join images i on i.owner_type = 'opinion' and i.owner_id = o.id where o.board_id = p_board_id and i.ink is not null)
$$;

create function some_boards(p_type text, p_seed text, p_count int) returns setof uuid
language sql stable security invoker set search_path = public as $$
  with start as (select md5(p_type || p_seed)::uuid as id)
  select id from (
    (select b.id, false as wrapped from boards b where b.status = 'approved' and b.type = p_type and b.id >= (select id from start) and is_pictured(b.id) order by b.id limit p_count)
    union all
    (select b.id, true from boards b where b.status = 'approved' and b.type = p_type and b.id < (select id from start) and is_pictured(b.id) order by b.id limit p_count)
  ) found order by wrapped, id limit p_count
$$;

create or replace function home_page(p_seed text) returns jsonb
language sql stable security invoker set search_path = public as $$
  with rated as materialized (select board_id as id, max(created_at) as said_at from opinions group by board_id),
  pictured as materialized (
    select b.id, b.type, md5(b.id || p_seed) as luck, exists (select from rated r where r.id = b.id) as is_rated
    from boards b where b.id = any (array(
      select some_boards(kind, p_seed, 9) from unnest(array['FISH', 'LOG', 'MID', 'SHORT', 'ALT', 'GUN']) kind
      union select r.id from rated r where is_pictured(r.id)
    )) and b.status = 'approved'
  ), highlighted as materialized (
    select id, is_rated, place from (select *, row_number() over (partition by is_rated order by luck) as place from pictured) placed where place <= 4
  ), picked as materialized (
    select distinct on (type) id, luck from pictured where id not in (select id from highlighted) order by type, luck
  ), latest as materialized (
    select distinct on (o.board_id) o.board_id, o.user_id, o.created_at, o.id from opinions o
    where o.board_id in (select b.id from rated r join boards b on b.id = r.id where b.status = 'approved' order by r.said_at desc, r.id limit 12)
    order by o.board_id, o.created_at desc, o.id
  ), shown as materialized (
    select * from board_list where id = any (array(select id from highlighted union all select id from picked union all select board_id from latest))
  ), quoted as (
    select h.place, h.is_rated, jsonb_build_object('board', to_jsonb(b),
      'best', case when h.is_rated then (select to_jsonb(c) from opinion_cards(p_board_id => h.id) c where c.text <> '' order by c.votes desc, c.created_at desc, c.id limit 1) end) as highlight
    from highlighted h join shown b on b.id = h.id
  )
  select jsonb_build_object(
    'highlight', (select highlight from quoted order by place, is_rated desc limit 1),
    'highlights', (select coalesce(jsonb_agg(highlight order by place, is_rated desc), '[]') from quoted),
    'picks', (select coalesce(jsonb_agg(to_jsonb(b) order by p.luck), '[]') from picked p join shown b on b.id = p.id),
    'latest', (
      select coalesce(jsonb_agg(jsonb_build_object('board', to_jsonb(b), 'opinion', to_jsonb(c)) order by l.created_at desc, l.id), '[]')
      from (select * from latest order by created_at desc, id limit 6) l join shown b on b.id = l.board_id, opinion_cards(p_board_id => l.board_id, p_user_id => l.user_id) c
    )
  )
$$;
