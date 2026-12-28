create or replace view board_stats with (security_invoker = true) as
select b.id as board_id, st.avg_rating, coalesce(st.opinion_count, 0) as opinion_count, st.buy_again_percent, st.top_vibe_tag
from boards b left join (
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
  group by o.board_id
) st on st.board_id = b.id;

create or replace function home_page(p_seed text) returns jsonb
language sql stable security invoker set search_path = public as $$
  with rated as materialized (select board_id as id, max(created_at) as said_at from opinions group by board_id),
  pictured as materialized (
    select distinct b.id, b.type, md5(b.id || p_seed) as luck, exists (select from rated r where r.id = b.id) as is_rated
    from boards b where b.status = 'approved' and (
      b.id in (select owner_id from images where owner_type = 'board' and ink is not null)
      or b.id in (select o.board_id from images i join opinions o on o.id = i.owner_id where i.owner_type = 'opinion' and i.ink is not null)
    )
  ), highlighted as materialized (
    select id, is_rated, place from (select *, row_number() over (partition by is_rated order by luck) as place from pictured) placed where place <= 4
  ), picked as materialized (
    select distinct on (type) id, luck from pictured where id not in (select id from highlighted) order by type, luck
  ), latest as materialized (
    select distinct on (o.board_id) o.board_id, o.user_id, o.created_at, o.id from opinions o
    where o.board_id in (select b.id from rated r join boards b on b.id = r.id where b.status = 'approved' order by r.said_at desc, r.id limit 12)
    order by o.board_id, o.created_at desc, o.id
  ), shown as materialized (
    select * from board_list where id in (select id from highlighted union all select id from picked union all select board_id from latest)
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

alter policy "opinions: visible listing" on opinions using (exists (select from boards b where b.id = board_id));
alter policy "fin opinions: visible listing" on fin_opinions using (exists (select from fins f where f.id = fin_id));
alter policy "scores: visible opinion" on opinion_scores using (exists (select from opinions o where o.id = opinion_id));
alter policy "tags: visible opinion and fin" on opinion_tags using (
  exists (select from opinions o where o.id = opinion_id) and (tag_type <> 'fin' or exists (select from fins f where f.id::text = value))
);
alter policy "votes: visible opinion" on opinion_votes using (exists (select from opinions o where o.id = opinion_id));
alter policy "wishes: visible listing" on wishes using (exists (select from boards b where b.id = board_id));
alter policy "videos: approved listing" on board_videos using (exists (select from boards b where b.id = board_id and b.status = 'approved'));
alter policy "images: visible owner" on images using (
  case owner_type
    when 'opinion' then exists (select from opinions o join boards b on b.id = o.board_id where o.id = owner_id and b.status = 'approved')
    when 'board' then exists (select from boards b where b.id = owner_id and b.status = 'approved')
    when 'shaper' then exists (select from shapers s where s.id = owner_id and s.status = 'approved')
    when 'fin' then exists (select from fins f where f.id = owner_id and f.status = 'approved')
    else true end
);
