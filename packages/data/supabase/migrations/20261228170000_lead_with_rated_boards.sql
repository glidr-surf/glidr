create or replace function home_page(p_seed text) returns jsonb
language sql stable set search_path = public
as $$
  with shuffled as materialized (
    select b.*, md5(b.id || p_seed) as luck from board_list b where b.image_ink is not null
  ),
  highlights as materialized (
    select * from (select *, row_number() over (partition by opinion_count > 0 order by luck) as place from shuffled) placed where place <= 4
  ),
  picks as (
    select distinct on (type) * from shuffled where id not in (select id from highlights) order by type, luck
  ),
  latest as (
    select * from (select distinct on (board_id) board_id, user_id, created_at, id from opinions order by board_id, created_at desc, id) newest
    order by created_at desc, id limit 6
  ),
  quoted as (
    select h.place, h.opinion_count = 0 as is_unrated, jsonb_build_object(
      'board', to_jsonb(h) - 'luck' - 'place',
      'best', (select to_jsonb(c) from opinion_cards(p_board_id => h.id) c where c.text <> '' order by c.votes desc, c.created_at desc, c.id limit 1)
    ) as highlight from highlights h
  )
  select jsonb_build_object(
    'highlight', (select highlight from quoted order by place, is_unrated limit 1),
    'highlights', (select coalesce(jsonb_agg(highlight order by place, is_unrated), '[]') from quoted),
    'picks', (select coalesce(jsonb_agg(to_jsonb(p) - 'luck' order by p.luck), '[]') from picks p),
    'latest', (
      select coalesce(jsonb_agg(jsonb_build_object('board', to_jsonb(b), 'opinion', to_jsonb(c)) order by l.created_at desc, l.id), '[]')
      from latest l join board_list b on b.id = l.board_id, opinion_cards(p_board_id => l.board_id, p_user_id => l.user_id) c
    )
  )
$$;
