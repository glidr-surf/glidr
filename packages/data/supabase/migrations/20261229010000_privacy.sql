alter table profiles add column share_size boolean not null default false;

create table profile_sizes (
  user_id uuid primary key references profiles(id) on delete cascade deferrable initially deferred,
  height text,
  weight text,
  awaiting_profile boolean not null default false
);
create index profile_sizes_awaiting on profile_sizes (user_id) where awaiting_profile;
alter table profile_sizes enable row level security;
revoke all on profile_sizes from public, anon, authenticated;
grant select on profile_sizes to anon, authenticated;
create policy "sizes: read own" on profile_sizes for select using (user_id = (select auth.uid()));

insert into profile_sizes (user_id, height, weight) select id, height, weight from profiles;
update profiles set height = null, weight = null where height is not null or weight is not null;

create function receive_profile_sizes() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.profile_sizes (user_id, height, weight, awaiting_profile)
    values (new.id, new.height, new.weight, true) on conflict (user_id) do nothing;
    if not new.share_size then new.height := null; new.weight := null; end if;
  elsif tg_argv[0] = 'height' then
    update public.profile_sizes set height = new.height where user_id = old.id;
  else
    update public.profile_sizes set weight = new.weight where user_id = old.id;
  end if;
  return new;
end;
$$;

create function finish_profile_inserts() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.profile_sizes s where awaiting_profile and not exists (select from public.profiles p where p.id = s.user_id);
  update public.profile_sizes set awaiting_profile = false where awaiting_profile;
  return null;
end;
$$;

create function explicit_size_consent() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.share_size := case when new.share_size then null else false end;
  return new;
end;
$$;

create function publish_profile_sizes() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.share_size := new.share_size is null;
  if new.share_size then
    select s.height, s.weight into new.height, new.weight from public.profile_sizes s where s.user_id = old.id;
  else
    new.height := null;
    new.weight := null;
  end if;
  return new;
end;
$$;

revoke all on function receive_profile_sizes(), finish_profile_inserts(), explicit_size_consent(), publish_profile_sizes() from public, anon, authenticated;
create trigger receive_inserted_sizes before insert on profiles for each row execute function receive_profile_sizes();
create trigger finish_profile_inserts after insert on profiles for each statement execute function finish_profile_inserts();
create trigger capture_height before update of height on profiles for each row execute function receive_profile_sizes('height');
create trigger capture_weight before update of weight on profiles for each row execute function receive_profile_sizes('weight');
create trigger explicit_size_consent before update of share_size on profiles for each row execute function explicit_size_consent();
create trigger publish_sizes before update of height, weight, share_size on profiles for each row execute function publish_profile_sizes();
alter table profiles add check (share_size or (height is null and weight is null));

create or replace function join_glidr() returns jsonb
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
  return (select jsonb_build_object('id', p.id, 'username', p.username, 'height', s.height, 'weight', s.weight, 'share_size', p.share_size, 'is_new', v_is_new)
    from profiles p join profile_sizes s on s.user_id = p.id where p.id = auth.uid());
end;
$$;

create table opinion_ownership (
  opinion_id uuid primary key references opinions(id) on delete cascade deferrable initially deferred,
  owned text not null check (owned in ('now', 'before', 'never')),
  awaiting_opinion boolean not null default false
);
create index opinion_ownership_awaiting on opinion_ownership (opinion_id) where awaiting_opinion;
alter table opinion_ownership enable row level security;
revoke all on opinion_ownership from public, anon, authenticated;
grant select on opinion_ownership to anon, authenticated;
create policy "ownership: read own" on opinion_ownership for select using (
  exists (select from opinions o where o.id = opinion_id and o.user_id = (select auth.uid()))
);

insert into opinion_ownership (opinion_id, owned) select id, owned from opinions;
drop trigger wish_came_true on opinions;
update opinions set owned = 'never' where owned <> 'never';

create function receive_ownership() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.opinion_ownership (opinion_id, owned, awaiting_opinion)
    values (new.id, new.owned, true) on conflict (opinion_id) do nothing;
  elsif new.owned is not null then
    update public.opinion_ownership set owned = new.owned where opinion_id = old.id;
  end if;
  new.owned := 'never';
  return new;
end;
$$;

create function finish_opinion_inserts() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.opinion_ownership w where awaiting_opinion and not exists (select from public.opinions o where o.id = w.opinion_id);
  update public.opinion_ownership set awaiting_opinion = false where awaiting_opinion;
  return null;
end;
$$;

revoke all on function receive_ownership(), finish_opinion_inserts() from public, anon, authenticated;
create trigger receive_ownership before insert or update of owned on opinions for each row execute function receive_ownership();
create trigger finish_opinion_inserts after insert on opinions for each statement execute function finish_opinion_inserts();
alter table opinions add check (owned = 'never');

create or replace function wish_came_true() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select from public.opinion_ownership where opinion_id = new.id and owned = 'now') then
    delete from public.wishes where user_id = new.user_id and board_id = new.board_id;
  end if;
  return null;
end;
$$;
create trigger wish_came_true after insert or update of owned on opinions for each row execute function wish_came_true();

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
    or not p_keep_rest and (tag_type <> 'fin' or p_tags ? 'fin')
  );
  insert into opinion_tags (opinion_id, tag_type, value)
  select v_id, t.key, v.value from jsonb_each(p_tags) t, jsonb_array_elements_text(t.value) v;
  return v_id;
end;
$$;

drop policy "follows: anyone can read" on follows;
create policy "follows: read own" on follows for select using (follower_id = (select auth.uid()));
drop policy "opinion_votes: anyone can read" on opinion_votes;
create policy "votes: read own" on opinion_votes for select using (user_id = (select auth.uid()));

create schema glidr_private;
revoke all on schema glidr_private from public, anon, authenticated;
create view glidr_private.vote_totals as
select opinion_id, count(*) filter (where vote = 1)::int as upvotes, count(*) filter (where vote = -1)::int as downvotes
from public.opinion_votes group by opinion_id;
grant select on glidr_private.vote_totals to anon, authenticated, service_role;

create or replace view opinion_vote_counts with (security_invoker = true) as
select v.opinion_id, v.upvotes, v.downvotes
from glidr_private.vote_totals v join opinions o on o.id = v.opinion_id;

drop view profile_stats;
create view profile_stats with (security_invoker = true) as
select p.id as user_id, count(distinct o.id)::int as opinion_count,
  count(distinct o.board_id) filter (where s.value = 5)::int as magic_board_count
from profiles p left join opinions o on o.user_id = p.id
left join opinion_scores s on s.opinion_id = o.id and s.criterion = 'overall_rating'
group by p.id;

create or replace function opinion_cards(p_board_id uuid default null, p_user_id uuid default null)
returns table (
  id uuid, board_id uuid, user_id uuid, username text, height text, weight text, text text, created_at timestamptz,
  scores jsonb, tags jsonb, votes int, my_vote int, photo jsonb, is_mine boolean, is_my_size boolean, is_followed boolean, fin jsonb, owned text
)
language sql stable security invoker set search_path = public
as $$
  select o.id, o.board_id, o.user_id, p.username,
    case when o.user_id = auth.uid() then me.height else p.height end,
    case when o.user_id = auth.uid() then me.weight else p.weight end, o.text, o.created_at,
    (select coalesce(jsonb_object_agg(s.criterion, s.value), '{}') from opinion_scores s where s.opinion_id = o.id),
    (select coalesce(jsonb_object_agg(t.tag_type, t.chosen), '{}') from (
      select tag_type, jsonb_agg(value order by value) as chosen from opinion_tags where opinion_id = o.id group by tag_type
    ) t),
    coalesce(v.upvotes - v.downvotes, 0), coalesce(mv.vote::int, 0),
    (select jsonb_build_object('id', i.id, 'path', i.path, 'ink', i.ink) from images i
      where i.owner_type = 'opinion' and i.owner_id = o.id and i.ink is not null order by i.position limit 1),
    coalesce(o.user_id = auth.uid(), false),
    coalesce(o.user_id <> auth.uid() and p.share_size and abs(pounds(p.height, p.weight) - pounds(me.height, me.weight)) <= 10, false),
    exists (select from follows f where f.follower_id = auth.uid() and f.following_id = o.user_id),
    (select jsonb_build_object('id', f.id, 'maker', f.maker, 'name', f.name)
      from opinion_tags t join fins f on f.id::text = t.value where t.opinion_id = o.id and t.tag_type = 'fin' order by f.id limit 1),
    coalesce(w.owned, 'never')
  from opinions o join profiles p on p.id = o.user_id
  left join profile_sizes me on me.user_id = auth.uid()
  left join opinion_ownership w on w.opinion_id = o.id and o.user_id = auth.uid()
  left join opinion_vote_counts v on v.opinion_id = o.id
  left join opinion_votes mv on mv.opinion_id = o.id and mv.user_id = auth.uid()
  where (p_board_id is null or o.board_id = p_board_id) and (p_user_id is null or o.user_id = p_user_id)
$$;

create or replace function fin_page(p_fin_id uuid) returns jsonb
language sql stable security invoker set search_path = public
as $$
  select jsonb_build_object(
    'fin', to_jsonb(f),
    'opinions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', o.id, 'user_id', o.user_id, 'username', p.username, 'height', coalesce(me.height, p.height), 'weight', coalesce(me.weight, p.weight),
        'rating', o.rating, 'text', o.text, 'is_mine', coalesce(o.user_id = auth.uid(), false)
      ) order by coalesce(o.user_id = auth.uid(), false) desc, o.created_at desc, o.id), '[]')
      from fin_opinions o join profiles p on p.id = o.user_id
      left join profile_sizes me on me.user_id = o.user_id and o.user_id = auth.uid()
      where o.fin_id = f.id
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

create or replace function surfer_page(p_user_id uuid) returns jsonb
language sql stable security invoker set search_path = public
as $$
  select jsonb_build_object(
    'surfer', jsonb_build_object('id', p.id, 'username', p.username, 'height', coalesce(me.height, p.height), 'weight', coalesce(me.weight, p.weight), 'share_size', p.share_size),
    'is_followed', exists (select from follows f where f.follower_id = auth.uid() and f.following_id = p.id),
    'magic', (select count(*) from opinion_scores s join opinions o on o.id = s.opinion_id where o.user_id = p.id and s.criterion = 'overall_rating' and s.value = 5),
    'upvotes', (select coalesce(sum(v.upvotes), 0) from opinion_vote_counts v join opinions o on o.id = v.opinion_id where o.user_id = p.id),
    'longest', (select coalesce(max(array_length(regexp_split_to_array(trim(o.text), '\s+'), 1)), 0) from opinions o where o.user_id = p.id),
    'rack', (
      select coalesce(jsonb_agg(jsonb_build_object('board', to_jsonb(b), 'opinion', to_jsonb(c)) order by c.created_at desc, c.id), '[]')
      from opinion_cards(p_user_id => p.id) c join board_list b on b.id = c.board_id
    ),
    'wishlist', (
      select coalesce(jsonb_agg(to_jsonb(b) order by w.created_at desc, b.id), '[]')
      from wishes w join board_list b on b.id = w.board_id where w.user_id = p.id
    )
  ) from profiles p left join profile_sizes me on me.user_id = p.id and p.id = auth.uid() where p.id = p_user_id
$$;
