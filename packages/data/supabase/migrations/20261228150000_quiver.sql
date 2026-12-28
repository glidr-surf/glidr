alter table opinions add column owned text not null default 'now' check (owned in ('now', 'before', 'never'));

create table wishes (
  user_id uuid not null references profiles(id) on delete cascade,
  board_id uuid not null references boards(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, board_id)
);
create index wishes_board on wishes (board_id);
alter table wishes enable row level security;
create policy "wishes: read own" on wishes for select using (auth.uid() = user_id);
create policy "wishes: add own" on wishes for insert with check (auth.uid() = user_id);
create policy "wishes: remove own" on wishes for delete using (auth.uid() = user_id);

create function wish_came_true() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  delete from wishes where user_id = new.user_id and board_id = new.board_id;
  return null;
end;
$$;
revoke execute on function wish_came_true() from public, anon, authenticated;
create trigger wish_came_true after insert or update on opinions for each row when (new.owned = 'now') execute function wish_came_true();

drop function opinion_cards(uuid, uuid);
create function opinion_cards(p_board_id uuid default null, p_user_id uuid default null)
returns table (
  id uuid, board_id uuid, user_id uuid, username text, height text, weight text, text text, created_at timestamptz,
  scores jsonb, tags jsonb, votes int, my_vote int, photo jsonb, is_mine boolean, is_my_size boolean, is_followed boolean, fin jsonb, owned text
)
language sql stable set search_path = public
as $$
  select
    o.id, o.board_id, o.user_id, p.username, p.height, p.weight, o.text, o.created_at,
    (select coalesce(jsonb_object_agg(s.criterion, s.value), '{}') from opinion_scores s where s.opinion_id = o.id),
    (select coalesce(jsonb_object_agg(t.tag_type, t.chosen), '{}') from (
      select tag_type, jsonb_agg(value order by value) as chosen from opinion_tags where opinion_id = o.id group by tag_type
    ) t),
    (select coalesce(sum(v.vote), 0)::int from opinion_votes v where v.opinion_id = o.id),
    coalesce((select v.vote::int from opinion_votes v where v.opinion_id = o.id and v.user_id = auth.uid()), 0),
    (select jsonb_build_object('id', i.id, 'path', i.path, 'ink', i.ink) from images i
      where i.owner_type = 'opinion' and i.owner_id = o.id and i.ink is not null order by i.position limit 1),
    coalesce(o.user_id = auth.uid(), false),
    coalesce(o.user_id <> auth.uid() and abs(pounds(p.height, p.weight) - (select pounds(me.height, me.weight) from profiles me where me.id = auth.uid())) <= 10, false),
    exists (select 1 from follows f where f.follower_id = auth.uid() and f.following_id = o.user_id),
    (select jsonb_build_object('id', f.id, 'maker', f.maker, 'name', f.name)
      from opinion_tags t join fins f on f.id::text = t.value where t.opinion_id = o.id and t.tag_type = 'fin' order by f.id limit 1),
    o.owned
  from opinions o join profiles p on p.id = o.user_id
  where (p_board_id is null or o.board_id = p_board_id) and (p_user_id is null or o.user_id = p_user_id)
$$;

drop function save_opinion(uuid, text, jsonb, jsonb, boolean);
create function save_opinion(p_board_id uuid, p_text text, p_scores jsonb, p_tags jsonb, p_keep_rest boolean default false, p_owned text default null) returns uuid
language plpgsql security invoker set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into opinions (board_id, user_id, text, owned)
  values (p_board_id, auth.uid(), p_text, coalesce(p_owned, 'now'))
  on conflict (board_id, user_id) do update set
    text = case when p_keep_rest then coalesce(excluded.text, opinions.text) else excluded.text end,
    owned = coalesce(p_owned, opinions.owned)
  returning id into v_id;

  delete from opinion_scores where opinion_id = v_id and (not p_keep_rest or p_scores ? criterion);
  insert into opinion_scores (opinion_id, criterion, value)
  select v_id, key, value::numeric from jsonb_each_text(p_scores);

  delete from opinion_tags where opinion_id = v_id and (
    jsonb_array_length(coalesce(p_tags -> tag_type, '[]')) > 0
    or not p_keep_rest and (tag_type <> 'fin' or p_tags ? 'fin')
  );
  insert into opinion_tags (opinion_id, tag_type, value)
  select v_id, t.key, v.value
  from jsonb_each(p_tags) t, jsonb_array_elements_text(t.value) v;

  return v_id;
end;
$$;
revoke execute on function save_opinion(uuid, text, jsonb, jsonb, boolean, text) from public, anon;
grant execute on function save_opinion(uuid, text, jsonb, jsonb, boolean, text) to authenticated;

create or replace function board_page(p_board_id uuid) returns jsonb
language sql stable set search_path = public
as $$
  select jsonb_build_object(
    'board', to_jsonb(b),
    'angles', board_angles(b.id),
    'facts', board_facts(b.id),
    'favourite_fins', favourite_fins(b.id),
    'is_wished', exists (select 1 from wishes w where w.board_id = b.id and w.user_id = auth.uid()),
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

create or replace function surfer_page(p_user_id uuid) returns jsonb
language sql stable set search_path = public
as $$
  select jsonb_build_object(
    'surfer', jsonb_build_object('id', p.id, 'username', p.username, 'height', p.height, 'weight', p.weight),
    'is_followed', exists (select 1 from follows f where f.follower_id = auth.uid() and f.following_id = p.id),
    'magic', (select count(*) from opinion_cards(p_user_id => p.id) c where c.scores ->> 'overall_rating' = '5'),
    'upvotes', (select count(*) from opinion_votes v join opinions o on o.id = v.opinion_id where o.user_id = p.id and v.vote = 1),
    'longest', (select coalesce(max(array_length(regexp_split_to_array(trim(o.text), '\s+'), 1)), 0) from opinions o where o.user_id = p.id),
    'rack', (
      select coalesce(jsonb_agg(jsonb_build_object('board', to_jsonb(b), 'opinion', to_jsonb(c)) order by c.created_at desc, c.id), '[]')
      from opinion_cards(p_user_id => p.id) c join board_list b on b.id = c.board_id
    ),
    'wishlist', (
      select coalesce(jsonb_agg(to_jsonb(b) order by w.created_at desc, b.id), '[]')
      from wishes w join board_list b on b.id = w.board_id where w.user_id = p.id
    )
  ) from profiles p where p.id = p_user_id
$$;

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
    select h.luck, jsonb_build_object(
      'board', to_jsonb(h) - 'luck' - 'place',
      'best', (select to_jsonb(c) from opinion_cards(p_board_id => h.id) c where c.text <> '' order by c.votes desc, c.created_at desc, c.id limit 1)
    ) as highlight from highlights h
  )
  select jsonb_build_object(
    'highlight', (select highlight from quoted order by luck limit 1),
    'highlights', (select coalesce(jsonb_agg(highlight order by luck), '[]') from quoted),
    'picks', (select coalesce(jsonb_agg(to_jsonb(p) - 'luck' order by p.luck), '[]') from picks p),
    'latest', (
      select coalesce(jsonb_agg(jsonb_build_object('board', to_jsonb(b), 'opinion', to_jsonb(c)) order by l.created_at desc, l.id), '[]')
      from latest l join board_list b on b.id = l.board_id, opinion_cards(p_board_id => l.board_id, p_user_id => l.user_id) c
    )
  )
$$;
