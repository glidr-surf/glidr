create table fins (
  id uuid primary key default gen_random_uuid(),
  maker text not null check (trim(maker) <> ''),
  name text not null check (trim(name) <> ''),
  setups text[] not null default '{}' check (setups <@ array['SINGLE', 'TWIN', 'TRI', 'QUAD', '2+1']),
  systems text[] not null default '{}',
  sizes text[] not null default '{}',
  source_url text,
  submitted_by uuid default auth.uid() references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index fins_name_key_ci on fins (lower(maker), lower(name));
alter table fins enable row level security;
create policy "fins: anyone reads" on fins for select using (true);
create policy "fins: surfers add" on fins for insert with check (submitted_by = auth.uid());

create table fin_opinions (
  id uuid primary key default gen_random_uuid(),
  fin_id uuid not null references fins (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  text text,
  created_at timestamptz not null default now(),
  unique (fin_id, user_id)
);
create index fin_opinions_user_idx on fin_opinions (user_id);
alter table fin_opinions enable row level security;
create policy "fin_opinions: anyone reads" on fin_opinions for select using (true);
create policy "fin_opinions: own insert" on fin_opinions for insert with check (user_id = auth.uid());
create policy "fin_opinions: own update" on fin_opinions for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "fin_opinions: own delete" on fin_opinions for delete using (user_id = auth.uid());

create index opinion_tags_fin_idx on opinion_tags (value) where tag_type = 'fin';

alter table images drop constraint images_owner_type_check;
alter table images add constraint images_owner_type_check check (owner_type in ('board', 'opinion', 'profile', 'shaper', 'fin'));

create view fin_list with (security_invoker = true) as
select
  f.id, f.maker, f.name, f.setups, f.systems, f.sizes, f.source_url,
  st.avg_rating, st.opinion_count,
  (select count(*)::int from opinion_tags t where t.tag_type = 'fin' and t.value = f.id::text) as rider_count,
  i.id as image_id, i.path as image_path,
  search_text(f.maker || ' ' || f.name) || ' ' || replace(search_text(f.maker || f.name), ' ', '') as search
from fins f
cross join lateral (select round(avg(o.rating), 1) as avg_rating, count(*)::int as opinion_count from fin_opinions o where o.fin_id = f.id) st
left join lateral (select id, path from images where owner_type = 'fin' and owner_id = f.id order by position, created_at limit 1) i on true;
grant select on fin_list to anon, authenticated;

create function find_fins(p_search text default '') returns setof fin_list
language sql stable set search_path = public
as $$
  select * from fin_list f
  where not exists (
    select 1 from unnest(string_to_array(search_text(normalize(p_search, NFC)), ' ')) word
    where word <> '' and f.search not like '%' || word || '%'
  )
$$;

create function add_fin(p_maker text, p_name text) returns uuid
language plpgsql security invoker set search_path = public
as $$
begin
  insert into fins (maker, name) values (trim(p_maker), trim(p_name)) on conflict do nothing;
  return (select id from fins where lower(maker) = lower(trim(p_maker)) and lower(name) = lower(trim(p_name)));
end;
$$;
revoke execute on function add_fin(text, text) from public, anon;
grant execute on function add_fin(text, text) to authenticated;

create function favourite_fins(p_board_id uuid) returns jsonb
language sql stable set search_path = public
as $$
  select coalesce(jsonb_agg(to_jsonb(ranked) - 'rating' order by surfers desc, rating desc, maker, name), '[]') from (
    select f.*, count(*)::int as surfers, avg(s.value) as rating
    from opinions o
    join opinion_tags t on t.opinion_id = o.id and t.tag_type = 'fin'
    join fin_list f on f.id::text = t.value
    join opinion_scores s on s.opinion_id = o.id and s.criterion = 'overall_rating'
    where o.board_id = p_board_id
    group by f.id, f.maker, f.name, f.setups, f.systems, f.sizes, f.source_url, f.avg_rating, f.opinion_count, f.rider_count, f.image_id, f.image_path, f.search
    order by surfers desc, rating desc, f.maker, f.name limit 3
  ) ranked
$$;

create function fin_page(p_fin_id uuid) returns jsonb
language sql stable set search_path = public
as $$
  select jsonb_build_object(
    'fin', to_jsonb(f),
    'opinions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', o.id, 'user_id', o.user_id, 'username', p.username, 'height', p.height, 'weight', p.weight,
        'rating', o.rating, 'text', o.text, 'is_mine', coalesce(o.user_id = auth.uid(), false)
      ) order by coalesce(o.user_id = auth.uid(), false) desc, o.created_at desc, o.id), '[]')
      from fin_opinions o join profiles p on p.id = o.user_id where o.fin_id = f.id
    ),
    'boards', (
      select coalesce(jsonb_agg(to_jsonb(b) order by paired.surfers desc, b.name, b.id), '[]')
      from (
        select o.board_id, count(*) as surfers from opinion_tags t join opinions o on o.id = t.opinion_id
        where t.tag_type = 'fin' and t.value = f.id::text group by o.board_id
      ) paired join board_list b on b.id = paired.board_id
    )
  ) from fin_list f where f.id = p_fin_id
$$;

drop function opinion_cards(uuid, uuid);
create function opinion_cards(p_board_id uuid default null, p_user_id uuid default null)
returns table (
  id uuid, board_id uuid, user_id uuid, username text, height text, weight text, text text, created_at timestamptz,
  scores jsonb, tags jsonb, votes int, my_vote int, photo jsonb, is_mine boolean, is_my_size boolean, is_followed boolean, fin jsonb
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
      from opinion_tags t join fins f on f.id::text = t.value where t.opinion_id = o.id and t.tag_type = 'fin' order by f.id limit 1)
  from opinions o join profiles p on p.id = o.user_id
  where (p_board_id is null or o.board_id = p_board_id) and (p_user_id is null or o.user_id = p_user_id)
$$;

create or replace function board_page(p_board_id uuid) returns jsonb
language sql stable set search_path = public
as $$
  select jsonb_build_object(
    'board', to_jsonb(b),
    'angles', board_angles(b.id),
    'facts', board_facts(b.id),
    'favourite_fins', favourite_fins(b.id),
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

create or replace function save_opinion(p_board_id uuid, p_text text, p_scores jsonb, p_tags jsonb, p_keep_rest boolean default false) returns uuid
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
