create function leading_number(value text) returns numeric
language sql immutable
as $$ select substring(value from '^\s*(\d+(?:\.\d+)?)')::numeric $$;

create function pounds(height text, weight text) returns numeric
language sql immutable
as $$
  select leading_number(weight) * case
    when concat(height, weight) ~* 'cm|kg' or leading_number(height) > 100 then 2.205 else 1
  end
$$;

create function average_score(p_board_id uuid, p_criterion text) returns numeric
language sql stable set search_path = public
as $$
  select avg(s.value) from opinion_scores s join opinions o on o.id = s.opinion_id
  where o.board_id = p_board_id and s.criterion = p_criterion
$$;

create function common_tags(p_board_id uuid, p_type text, p_count int) returns jsonb
language sql stable set search_path = public
as $$
  select coalesce(jsonb_agg(value order by uses desc, value), '[]') from (
    select t.value, count(*) as uses from opinion_tags t join opinions o on o.id = t.opinion_id
    where o.board_id = p_board_id and t.tag_type = p_type
    group by t.value order by uses desc, t.value limit p_count
  ) ranked
$$;

create function opinion_cards(p_board_id uuid default null, p_user_id uuid default null)
returns table (
  id uuid, board_id uuid, user_id uuid, username text, height text, weight text, text text, created_at timestamptz,
  scores jsonb, tags jsonb, votes int, my_vote int, photo jsonb, is_mine boolean, is_my_size boolean, is_followed boolean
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
    exists (select 1 from follows f where f.follower_id = auth.uid() and f.following_id = o.user_id)
  from opinions o join profiles p on p.id = o.user_id
  where (p_board_id is null or o.board_id = p_board_id) and (p_user_id is null or o.user_id = p_user_id)
$$;

create function board_facts(p_board_id uuid) returns jsonb
language sql stable set search_path = public
as $$
  select jsonb_build_object(
    'buy_again', (
      select jsonb_build_object('yes', count(*) filter (where s.value = 1), 'asked', count(*))
      from opinion_scores s join opinions o on o.id = s.opinion_id
      where o.board_id = p_board_id and s.criterion = 'buy_again'
    ),
    'rides', (
      select coalesce(jsonb_object_agg(criterion, chosen), '{}') from (
        select s.criterion, jsonb_agg(s.value order by s.value) as chosen
        from opinion_scores s join opinions o on o.id = s.opinion_id
        where o.board_id = p_board_id and s.criterion in ('speed', 'manoeuvrability', 'paddle_power')
        group by s.criterion
      ) scored
    ),
    'waves', (
      select coalesce(jsonb_object_agg(value, share), '{}') from (
        select t.value, round(count(*)::numeric / (
          select count(distinct o2.id) from opinion_tags t2 join opinions o2 on o2.id = t2.opinion_id
          where o2.board_id = p_board_id and t2.tag_type = 'wave_size'
        ), 3) as share
        from opinion_tags t join opinions o on o.id = t.opinion_id
        where o.board_id = p_board_id and t.tag_type = 'wave_size'
        group by t.value
      ) ridden
    ),
    'lengths', (
      select coalesce(jsonb_agg(distinct t.value), '[]') from opinion_tags t join opinions o on o.id = t.opinion_id
      where o.board_id = p_board_id and t.tag_type = 'board_length'
    ),
    'fins', common_tags(p_board_id, 'fin_setup', 2),
    'roles', common_tags(p_board_id, 'quiver_role', 2),
    'conditions', common_tags(p_board_id, 'wave_quality', 2),
    'vibes', common_tags(p_board_id, 'vibe_tag', 1)
  )
$$;

create function board_page(p_board_id uuid) returns jsonb
language sql stable set search_path = public
as $$
  select jsonb_build_object(
    'board', to_jsonb(b),
    'facts', board_facts(b.id),
    'opinions', (
      select coalesce(jsonb_agg(to_jsonb(c) order by c.is_mine desc, c.is_my_size desc, c.is_followed desc, c.votes desc, c.created_at desc, c.id), '[]')
      from opinion_cards(p_board_id => b.id) c
    )
  ) from board_list b where b.id = p_board_id
$$;

create function same_litres(p_left jsonb, p_right jsonb) returns jsonb
language sql immutable
as $$
  with sizes as (
    select side, size, (size ->> 3)::numeric as litres
    from (values (1, p_left), (2, p_right)) boards (side, stock), jsonb_array_elements(coalesce(nullif(stock, 'null'), '[]')) size
    where size ->> 3 is not null
  ),
  shared as (
    select max(low) as low, min(high) as high, count(*) as sides, round((max(low) + min(high)) / 2) as litres
    from (select min(litres) as low, max(litres) as high from sizes group by side) ranges
  ),
  nearest as (
    select distinct on (side) side, size, abs(sizes.litres - shared.litres) as gap
    from sizes, shared order by side, abs(sizes.litres - shared.litres), sizes.litres
  )
  select jsonb_build_object('litres', shared.litres, 'sizes', (select jsonb_agg(size order by side) from nearest))
  from shared
  where shared.sides = 2 and shared.low <= shared.high and not exists (select 1 from nearest where gap > 2)
$$;

create function compare_page(p_left uuid, p_right uuid) returns jsonb
language sql stable set search_path = public
as $$
  with pair as (
    select row_number() over (order by b.id <> p_left) as side, b.* from board_list b where b.id in (p_left, p_right)
  ),
  rides as (
    select r.key,
      (select jsonb_agg(round(average_score(pair.id, r.key), 2) order by side) from pair) as averages,
      (select min(scored) from (
        select (select count(*) from opinion_scores s join opinions o on o.id = s.opinion_id where o.board_id = pair.id and s.criterion = r.key) as scored from pair
      ) counts) as fewest
    from unnest(array['speed', 'manoeuvrability', 'paddle_power']) with ordinality r (key, place)
  )
  select jsonb_build_object(
    'sides', (
      select jsonb_agg(jsonb_build_object(
        'board', to_jsonb(pair) - 'side',
        'facts', board_facts(pair.id),
        'best', (select to_jsonb(c) from opinion_cards(p_board_id => pair.id) c where c.text is not null order by c.votes desc, c.created_at desc, c.id limit 1),
        'my_rating', (select (c.scores ->> 'overall_rating')::int from opinion_cards(p_board_id => pair.id, p_user_id => auth.uid()) c where auth.uid() is not null),
        'wins', (
          select coalesce(jsonb_agg(key order by key), '[]') from rides
          where fewest >= 2 and (averages ->> (pair.side - 1)::int)::numeric - (averages ->> (2 - pair.side)::int)::numeric >= 0.75
        )
      ) order by side) from pair
    ),
    'is_callable', (select coalesce(bool_or(fewest >= 2), false) from rides),
    'averages', (select jsonb_object_agg(key, averages) from rides),
    'ridden_both', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', l.user_id, 'username', l.username, 'height', l.height, 'weight', l.weight,
        'ratings', jsonb_build_array(l.scores -> 'overall_rating', r.scores -> 'overall_rating')
      ) order by l.is_mine desc, l.username), '[]')
      from opinion_cards(p_board_id => p_left) l join opinion_cards(p_board_id => p_right) r on r.user_id = l.user_id
    ),
    'same_litres', (select same_litres(l.stock_sizes, r.stock_sizes) from pair l, pair r where l.side = 1 and r.side = 2)
  )
  where (select count(*) from pair) = 2
$$;

create function surfer_page(p_user_id uuid) returns jsonb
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
    )
  ) from profiles p where p.id = p_user_id
$$;

create function next_boards(p_count int default 3) returns setof board_list
language sql stable set search_path = public
as $$
  select * from board_list b
  where not exists (select 1 from opinions o where o.board_id = b.id and o.user_id = auth.uid())
  order by b.opinion_count desc, b.avg_rating desc nulls last, b.name, b.id limit p_count
$$;

create function join_glidr() returns jsonb
language plpgsql security invoker set search_path = public
as $$
declare
  names constant text[] := array['SaltyFish', 'KookPatrol', 'BarrelDodger', 'SoupSipper', 'WaxedPoetic', 'FrothGrom', 'ReefRash', 'DawnPatrol', 'GromWrangler', 'PointBreakPete'];
  v_is_new boolean := false;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  while not exists (select 1 from profiles where id = auth.uid()) loop
    insert into profiles (id, username)
    values (auth.uid(), names[1 + floor(random() * array_length(names, 1))::int] || '_' || floor(random() * 10000)::int)
    on conflict do nothing;
    v_is_new := found;
  end loop;
  return (select jsonb_build_object('id', id, 'username', username, 'height', height, 'weight', weight, 'is_new', v_is_new) from profiles where id = auth.uid());
end;
$$;

drop function save_opinion(uuid, text, jsonb, jsonb);
create function save_opinion(p_board_id uuid, p_text text, p_scores jsonb, p_tags jsonb, p_keep_rest boolean default false) returns uuid
language plpgsql security invoker set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into opinions (board_id, user_id, text)
  values (p_board_id, auth.uid(), p_text)
  on conflict (board_id, user_id) do update
    set text = case when p_keep_rest then coalesce(excluded.text, opinions.text) else excluded.text end
  returning id into v_id;

  delete from opinion_scores where opinion_id = v_id and (not p_keep_rest or p_scores ? criterion);
  insert into opinion_scores (opinion_id, criterion, value)
  select v_id, key, value::numeric from jsonb_each_text(p_scores);

  delete from opinion_tags where opinion_id = v_id and (not p_keep_rest or jsonb_array_length(coalesce(p_tags -> tag_type, '[]')) > 0);
  insert into opinion_tags (opinion_id, tag_type, value)
  select v_id, t.key, v.value
  from jsonb_each(p_tags) t, jsonb_array_elements_text(t.value) v;

  return v_id;
end;
$$;

revoke execute on function save_opinion(uuid, text, jsonb, jsonb, boolean) from public, anon;
grant execute on function save_opinion(uuid, text, jsonb, jsonb, boolean) to authenticated;
revoke execute on function join_glidr() from public, anon;
grant execute on function join_glidr() to authenticated;

create function find_boards(p_search text default '') returns setof board_list
language sql stable set search_path = public
as $$
  select * from board_list b
  where not exists (
    select 1 from unnest(string_to_array(search_text(normalize(p_search, NFC)), ' ')) word
    where word <> '' and b.search not like '%' || word || '%'
  )
$$;
