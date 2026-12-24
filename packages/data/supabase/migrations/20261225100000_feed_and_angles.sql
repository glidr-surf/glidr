alter table images
  add column angle text not null default 'deck' check (angle in ('deck', 'bottom', 'side')),
  add constraint only_the_deck_has_an_ink check (angle = 'deck' or ink is null);

create function board_angles(p_board_id uuid) returns jsonb
language sql stable set search_path = public
as $$
  select coalesce(jsonb_object_agg(angle, jsonb_build_object('id', id, 'path', path)), '{}') from images
  where owner_type = 'board' and owner_id = p_board_id and angle <> 'deck' and uploaded_by is null
$$;

create or replace function board_page(p_board_id uuid) returns jsonb
language sql stable set search_path = public
as $$
  select jsonb_build_object(
    'board', to_jsonb(b),
    'angles', board_angles(b.id),
    'facts', board_facts(b.id),
    'opinions', (
      select coalesce(jsonb_agg(to_jsonb(c) order by c.is_mine desc, c.is_my_size desc, c.is_followed desc, c.votes desc, c.created_at desc, c.id), '[]')
      from opinion_cards(p_board_id => b.id) c
    ),
    'videos', (
      select coalesce(jsonb_agg(jsonb_build_object('youtube', v.youtube, 'critic', v.critic, 'about', v.about, 'minutes', v.minutes) order by v.critic, v.youtube), '[]')
      from board_videos v where v.board_id = b.id
    )
  ) from board_list b where b.id = p_board_id
$$;

create function home_page(p_seed text) returns jsonb
language sql stable set search_path = public
as $$
  with shuffled as materialized (
    select b.*, md5(b.id || p_seed) as luck from board_list b where b.image_ink is not null
  ),
  highlight as (select * from shuffled order by luck limit 1),
  picks as (
    select distinct on (type) * from shuffled where id <> (select id from highlight) order by type, luck
  ),
  latest as (
    select * from (select distinct on (board_id) board_id, user_id, created_at, id from opinions order by board_id, created_at desc, id) newest
    order by created_at desc, id limit 6
  )
  select jsonb_build_object(
    'highlight', (select jsonb_build_object(
      'board', to_jsonb(h) - 'luck',
      'best', (select to_jsonb(c) from opinion_cards(p_board_id => h.id) c where c.text <> '' order by c.votes desc, c.created_at desc, c.id limit 1)
    ) from highlight h),
    'picks', (select coalesce(jsonb_agg(to_jsonb(p) - 'luck' order by p.luck), '[]') from picks p),
    'latest', (
      select coalesce(jsonb_agg(jsonb_build_object('board', to_jsonb(b), 'opinion', to_jsonb(c)) order by l.created_at desc, l.id), '[]')
      from latest l join board_list b on b.id = l.board_id, opinion_cards(p_board_id => l.board_id, p_user_id => l.user_id) c
    )
  )
$$;
