alter table fins add column status text not null default 'approved' check (status in ('pending', 'approved'));
alter table fins alter column submitted_by drop default;
update shapers set submitted_by = null where status = 'approved' and submitted_by is not null;
update boards set submitted_by = null where status = 'approved' and submitted_by is not null;
update fins set submitted_by = null where submitted_by is not null;

alter table boards add constraint approved_board_is_anonymous check (status <> 'approved' or submitted_by is null);
alter table shapers add constraint approved_shaper_is_anonymous check (status <> 'approved' or submitted_by is null);
alter table fins add constraint approved_fin_is_anonymous check ((status = 'approved') = (submitted_by is null));

create unique index approved_shaper_name on shapers (lower(name)) where status = 'approved';
create unique index suggested_shaper_name on shapers (submitted_by, lower(name)) where status = 'pending';
create unique index approved_board_name on boards (shaper_id, lower(name)) where status = 'approved';
create unique index suggested_board_name on boards (submitted_by, shaper_id, lower(name)) where status = 'pending';
create unique index approved_fin_name on fins (lower(maker), lower(name)) where status = 'approved';
create unique index suggested_fin_name on fins (submitted_by, lower(maker), lower(name)) where status = 'pending';
drop index shapers_name_key_ci, boards_name_key_ci, fins_name_key_ci;

alter table opinions drop constraint opinions_board_id_fkey,
  add constraint opinions_board_id_fkey foreign key (board_id) references boards(id) on delete cascade;

revoke all on boards, shapers, fins from public, anon, authenticated;
grant select on boards, shapers, fins to anon, authenticated;
grant select, insert, update, delete on boards, shapers, fins to service_role;
drop policy "boards: authenticated insert" on boards;
drop policy "shapers: authenticated insert" on shapers;
drop policy "fins: surfers add" on fins;
drop policy "fins: anyone reads" on fins;
create policy "fins: approved catalogue" on fins for select using (status = 'approved');
create policy "boards: own suggestions" on boards for select to authenticated using (status = 'pending' and submitted_by = (select auth.uid()));
create policy "shapers: own suggestions" on shapers for select to authenticated using (status = 'pending' and submitted_by = (select auth.uid()));
create policy "fins: own suggestions" on fins for select to authenticated using (status = 'pending' and submitted_by = (select auth.uid()));

create policy "opinions: visible listing" on opinions as restrictive using (board_id in (select id from boards));
create policy "fin opinions: visible listing" on fin_opinions as restrictive using (fin_id in (select id from fins));
create policy "scores: visible opinion" on opinion_scores as restrictive using (opinion_id in (select id from opinions));
create policy "tags: visible opinion and fin" on opinion_tags as restrictive using (
  opinion_id in (select id from opinions) and (tag_type <> 'fin' or value in (select id::text from fins))
);
create policy "votes: visible opinion" on opinion_votes as restrictive using (opinion_id in (select id from opinions));
create policy "wishes: visible listing" on wishes as restrictive using (board_id in (select id from boards));
create policy "videos: approved listing" on board_videos as restrictive using (board_id in (select id from boards where status = 'approved'));

alter view board_stats set (security_invoker = true);
alter view shaper_stats set (security_invoker = true);

create or replace function add_board(p_name text, p_shaper text, p_type text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  who constant uuid := auth.uid();
  maker constant text := trim(p_shaper);
  model constant text := trim(p_name);
  shaper_id_found uuid;
  board_id_found uuid;
begin
  if who is null then raise exception 'Sign in to suggest a board'; end if;
  if nullif(model, '') is null or nullif(maker, '') is null then raise exception 'A board needs a name and a shaper'; end if;
  perform pg_advisory_xact_lock(hashtextextended(lower(maker), 1));
  select b.id into board_id_found from public.boards b join public.shapers s on s.id = b.shaper_id
    where lower(s.name) = lower(maker) and lower(b.name) = lower(model)
      and (b.status = 'approved' and s.status = 'approved' or b.status = 'pending' and b.submitted_by = who)
    order by b.status = 'approved' desc limit 1;
  if found then return board_id_found; end if;
  if p_type is null or p_type not in ('FISH','LOG','MID','SHORT','ALT','GUN') then raise exception 'Choose a board type'; end if;
  select id into shaper_id_found from public.shapers where lower(name) = lower(maker)
    and (status = 'approved' or status = 'pending' and submitted_by = who) order by status = 'approved' desc limit 1;
  if not found then
    insert into public.shapers (name, status, submitted_by) values (maker, 'pending', who) returning id into shaper_id_found;
  end if;
  insert into public.boards (name, shaper_id, type, status, submitted_by) values (model, shaper_id_found, p_type, 'pending', who) returning id into board_id_found;
  return board_id_found;
end;
$$;

create or replace function add_fin(p_maker text, p_name text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  who constant uuid := auth.uid();
  brand constant text := trim(p_maker);
  model constant text := trim(p_name);
  fin_id_found uuid;
begin
  if who is null then raise exception 'Sign in to suggest fins'; end if;
  if nullif(brand, '') is null or nullif(model, '') is null then raise exception 'Fins need a maker and a name'; end if;
  perform pg_advisory_xact_lock(hashtextextended(lower(brand), 2));
  select id into fin_id_found from public.fins where lower(maker) = lower(brand) and lower(name) = lower(model)
    and (status = 'approved' or status = 'pending' and submitted_by = who) order by status = 'approved' desc limit 1;
  if not found then
    insert into public.fins (maker, name, status, submitted_by) values (brand, model, 'pending', who) returning id into fin_id_found;
  end if;
  return fin_id_found;
end;
$$;

create view listing_review_queue with (security_invoker = true) as
select 'board'::text as kind, b.id, s.name as maker, b.name, b.submitted_by, b.created_at
from boards b join shapers s on s.id = b.shaper_id where b.status = 'pending'
union all
select 'fin', id, maker, name, submitted_by, created_at from fins where status = 'pending';
revoke all on listing_review_queue from public, anon, authenticated;
grant select on listing_review_queue to service_role;

create function verify_listing(p_kind text, p_id uuid, p_approve boolean) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_maker text;
  model text;
  original_shaper uuid;
  official_shaper uuid;
  existing uuid;
begin
  if p_approve is null or p_id is null then raise exception 'Supply a listing and a decision'; end if;
  if p_kind = 'board' then
    select s.name, b.name, b.shaper_id into v_maker, model, original_shaper from public.boards b join public.shapers s on s.id = b.shaper_id
      where b.id = p_id and b.status = 'pending';
    if not found then return; end if;
    perform pg_advisory_xact_lock(hashtextextended(lower(v_maker), 1));
    perform 1 from public.boards where id = p_id and status = 'pending' for update;
    if not found then return; end if;
    if p_approve then
      select id into official_shaper from public.shapers where status = 'approved' and lower(name) = lower(v_maker);
      if not found then
        update public.shapers set status = 'approved', submitted_by = null where id = original_shaper;
        official_shaper := original_shaper;
      end if;
      select id into existing from public.boards where status = 'approved' and shaper_id = official_shaper and lower(name) = lower(model);
      if not found then
        update public.boards set status = 'approved', submitted_by = null, shaper_id = official_shaper where id = p_id;
      else
        insert into public.wishes (user_id, board_id, created_at)
          select w.user_id, existing, w.created_at from public.wishes w where w.board_id = p_id
          and not exists (select 1 from public.opinions o join public.opinion_ownership q on q.opinion_id = o.id
            where o.board_id = existing and o.user_id = w.user_id and q.owned = 'now') on conflict do nothing;
        with moved as (
          update public.opinions o set board_id = existing where o.board_id = p_id
            and not exists (select 1 from public.opinions prior where prior.board_id = existing and prior.user_id = o.user_id)
          returning id, user_id
        )
        delete from public.wishes w using moved m, public.opinion_ownership q
          where w.board_id = existing and w.user_id = m.user_id and q.opinion_id = m.id and q.owned = 'now';
        delete from public.boards where id = p_id;
      end if;
    else
      delete from public.boards where id = p_id;
    end if;
    delete from public.shapers where id = original_shaper and status = 'pending' and not exists (select 1 from public.boards where shaper_id = original_shaper);
  elsif p_kind = 'fin' then
    select f.maker, f.name into v_maker, model from public.fins f where f.id = p_id and f.status = 'pending';
    if not found then return; end if;
    perform pg_advisory_xact_lock(hashtextextended(lower(v_maker), 2));
    perform 1 from public.fins where id = p_id and status = 'pending' for update;
    if not found then return; end if;
    if p_approve then
      select f.id into existing from public.fins f where f.status = 'approved' and lower(f.maker) = lower(v_maker) and lower(f.name) = lower(model);
      if not found then
        update public.fins set status = 'approved', submitted_by = null where id = p_id;
        return;
      end if;
      update public.fin_opinions o set fin_id = existing where o.fin_id = p_id
        and not exists (select 1 from public.fin_opinions prior where prior.fin_id = existing and prior.user_id = o.user_id);
      insert into public.opinion_tags (opinion_id, tag_type, value)
        select opinion_id, 'fin', existing::text from public.opinion_tags where tag_type = 'fin' and value = p_id::text on conflict do nothing;
    end if;
    delete from public.fins where id = p_id;
  else
    raise exception 'Choose board or fin';
  end if;
end;
$$;
revoke all on function verify_listing(text,uuid,boolean) from public, anon, authenticated;
grant execute on function verify_listing(text,uuid,boolean) to service_role;

create function remove_listing_suggestions() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.boards where submitted_by = old.id and status <> 'approved';
  delete from public.shapers where submitted_by = old.id and status <> 'approved';
  delete from public.fins where submitted_by = old.id and status = 'pending';
  return old;
end;
$$;
revoke all on function remove_listing_suggestions() from public, anon, authenticated;
create trigger remove_listing_suggestions before delete on profiles for each row execute function remove_listing_suggestions();

create function remove_fin_tags() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.opinion_tags where tag_type = 'fin' and value = old.id::text;
  return old;
end;
$$;
revoke all on function remove_fin_tags() from public, anon, authenticated;
create trigger remove_fin_tags after delete on fins for each row execute function remove_fin_tags();

create function keep_reviewed_opinion_board() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  raise exception 'An opinion belongs to the board it was written for';
end;
$$;
revoke all on function keep_reviewed_opinion_board() from public, anon, authenticated;
create trigger keep_reviewed_opinion_board before update of board_id on opinions for each row
  when (new.board_id <> old.board_id and current_user in ('authenticated', 'anon')) execute function keep_reviewed_opinion_board();

create function may_upload_listing_photo(p_kind text, p_id text) returns boolean language sql stable security invoker set search_path = '' as $$
  select case p_kind
    when 'opinion' then exists (select 1 from public.opinions o join public.boards b on b.id = o.board_id
      where o.id::text = p_id and o.user_id = (select auth.uid()) and b.status = 'approved')
    when 'profile' then p_id = (select auth.uid())::text
    else false end
$$;
revoke all on function may_upload_listing_photo(text,text) from public, anon;
grant execute on function may_upload_listing_photo(text,text) to authenticated;

create policy "images: approved uploads" on images as restrictive for insert to authenticated with check (
  split_part(path, '/', 1) = owner_type and split_part(path, '/', 2) = owner_id::text and may_upload_listing_photo(owner_type, owner_id::text)
);
create policy "images: visible owner" on images as restrictive for select using (
  case owner_type
    when 'opinion' then owner_id in (select o.id from opinions o join boards b on b.id = o.board_id where b.status = 'approved')
    when 'board' then owner_id in (select id from boards where status = 'approved')
    when 'shaper' then owner_id in (select id from shapers where status = 'approved')
    when 'fin' then owner_id in (select id from fins where status = 'approved')
    else true end
);
create policy "images bucket: approved upload targets" on storage.objects as restrictive for insert to authenticated with check (
  bucket_id <> 'images' or public.may_upload_listing_photo(split_part(name, '/', 1), split_part(name, '/', 2))
);
create policy "images bucket: approved move targets" on storage.objects as restrictive for update to authenticated using (true) with check (
  bucket_id <> 'images' or public.may_upload_listing_photo(split_part(name, '/', 1), split_part(name, '/', 2))
);

create or replace view board_list with (security_invoker = true) as
select b.id, b.name, b.shaper_id, s.name as shaper, b.type,
  b.length, b.width, b.thickness, b.volume, b.stock_sizes, b.source_url, b.verdict,
  st.avg_rating, coalesce(st.opinion_count, 0) as opinion_count, st.buy_again_percent, st.top_vibe_tag,
  i.id as image_id, i.path as image_path,
  search_text(b.name || ' ' || s.name) || ' ' || replace(search_text(b.name || s.name), ' ', '') as search,
  i.ink as image_ink, i.uploaded_by as image_by, p.username as image_by_name, c.controversy, b.status = 'pending' as pending
from boards b join shapers s on s.id = b.shaper_id
left join lateral (select * from board_stats where board_id = b.id offset 0) st on true
left join lateral (
  select nullif(round(stddev_pop(os.value) * count(*) / (count(*) + 2), 3), 0) as controversy
  from opinions o join opinion_scores os on os.opinion_id = o.id and os.criterion = 'overall_rating' where o.board_id = b.id
) c on true
left join lateral (
  select * from (
    select id, path, ink, uploaded_by, owner_type, position, created_at from images where owner_type = 'board' and owner_id = b.id
    union all
    select im.id, im.path, im.ink, im.uploaded_by, im.owner_type, im.position, im.created_at
      from opinions o join images im on im.owner_type = 'opinion' and im.owner_id = o.id where o.board_id = b.id
  ) photos order by ink is null, owner_type, position, created_at limit 1
) i on b.status = 'approved'
left join profiles p on p.id = i.uploaded_by
where b.status = 'approved' or b.status = 'pending' and b.submitted_by = (select auth.uid());

create or replace view fin_list with (security_invoker = true) as
select f.id, f.maker, f.name, f.setups, f.systems, f.sizes, f.source_url, st.avg_rating, st.opinion_count,
  (select count(*)::int from opinion_tags t where t.tag_type = 'fin' and t.value = f.id::text) as rider_count,
  i.id as image_id, i.path as image_path,
  search_text(f.maker || ' ' || f.name) || ' ' || replace(search_text(f.maker || f.name), ' ', '') as search,
  f.status = 'pending' as pending
from fins f cross join lateral (
  select round(avg(o.rating), 1) as avg_rating, count(*)::int as opinion_count from fin_opinions o where o.fin_id = f.id
) st left join lateral (
  select id, path from images where owner_type = 'fin' and owner_id = f.id and uploaded_by is null order by position, created_at limit 1
) i on f.status = 'approved'
where f.status = 'approved' or f.status = 'pending' and f.submitted_by = (select auth.uid());

create or replace function favourite_fins(p_board_id uuid) returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(ranked.fin || jsonb_build_object('surfers', ranked.surfers) order by ranked.surfers desc, ranked.rating desc, ranked.maker, ranked.name), '[]')
  from (
    select to_jsonb(f) as fin, f.maker, f.name, counts.surfers, counts.rating from (
      select t.value, count(*)::int as surfers, avg(s.value) as rating
      from opinions o join opinion_tags t on t.opinion_id = o.id and t.tag_type = 'fin'
      join opinion_scores s on s.opinion_id = o.id and s.criterion = 'overall_rating'
      where o.board_id = p_board_id group by t.value
    ) counts join fin_list f on f.id::text = counts.value
    order by counts.surfers desc, counts.rating desc, f.maker, f.name limit 3
  ) ranked
$$;

create or replace function find_boards(
  p_search text default '', p_length numrange default '(,)', p_width numrange default '(,)',
  p_thickness numrange default '(,)', p_volume numrange default '(,)'
) returns setof board_list language sql stable set search_path = public as $$
  with named as materialized (
    select b.id, search_text(b.name || ' ' || s.name) || ' ' || replace(search_text(b.name || s.name), ' ', '') as search
    from boards b join shapers s on s.id = b.shaper_id
    where b.status = 'approved' or b.status = 'pending' and b.submitted_by = (select auth.uid())
  ), exact as materialized (
    select id from named where not exists (select 1 from unnest(search_words(p_search)) word where search not like '%' || word || '%')
  ), found as materialized (
    select id from exact union all select id from named where not exists (select 1 from exact)
      and not exists (select 1 from unnest(search_words(p_search)) word where search not like '%' || word || '%' and not sounds_like(word, search))
  )
  select b.* from found join board_list b on b.id = found.id where exists (
    select 1 from jsonb_array_elements(coalesce(nullif(b.stock_sizes, '[]'), jsonb_build_array(jsonb_build_array(b.length,b.width,b.thickness,b.volume)))) size
    where measures(size ->> 0, p_length) and measures(size ->> 1, p_width) and measures(size ->> 2, p_thickness) and measures(size ->> 3, p_volume)
  )
$$;

create or replace function catalogue(p_known text default '') returns jsonb language sql stable set search_path = public as $$
  with lists as materialized (
    select jsonb_build_object('boards', (
      select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(b) - array['source_url','verdict','buy_again_percent','top_vibe_tag','search'])
        order by b.opinion_count desc,b.avg_rating desc nulls last,b.image_ink nulls last,b.name,b.id), '[]') from board_list b where not pending
    ), 'fins', (
      select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(f) - array['source_url','search'])
        order by f.opinion_count desc,f.rider_count desc,f.avg_rating desc nulls last,f.id), '[]') from fin_list f where not pending
    )) as data
  ), versioned as (select data, md5(data::text) as version from lists)
  select (case when version = p_known then '{}'::jsonb else data end) || jsonb_build_object('version', version) from versioned
$$;

drop function shelf(text);
create function shelf(p_known text default '', p_pending boolean default false) returns jsonb language sql stable set search_path = public as $$
  with board as materialized (select * from board_list), fin as materialized (select * from fin_list), lists as materialized (
    select jsonb_build_object('boards', (
      select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(b) - array['source_url','verdict','buy_again_percent','top_vibe_tag','search','avg_rating','controversy']) || '{"opinion_count":0}'
        order by b.image_ink nulls last,b.name,b.id), '[]') from board b where not pending
    ), 'fins', (
      select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(f) - array['source_url','search','avg_rating']) || '{"opinion_count":0,"rider_count":0}' order by f.id), '[]') from fin f where not pending
    )) as data
  ), versioned as (select data, md5(data::text) as version from lists)
  select (case when version = p_known then '{}'::jsonb else data end) || jsonb_build_object('version', version, 'scores', jsonb_build_object(
    'boards', (select coalesce(jsonb_object_agg(id,jsonb_build_object('avg_rating',avg_rating,'opinion_count',opinion_count,'controversy',controversy)), '{}') from board where not pending and opinion_count > 0),
    'fins', (select coalesce(jsonb_object_agg(id,jsonb_build_object('avg_rating',avg_rating,'opinion_count',opinion_count,'rider_count',rider_count)), '{}') from fin where not pending and (opinion_count > 0 or rider_count > 0))
  )) || case when p_pending and auth.uid() is not null then jsonb_build_object('pending',jsonb_build_object(
    'boards',(select coalesce(jsonb_agg(to_jsonb(b) order by b.name,b.id),'[]') from board b where pending),
    'fins',(select coalesce(jsonb_agg(to_jsonb(f) order by f.id),'[]') from fin f where pending)
  )) else '{}'::jsonb end from versioned
$$;

create or replace function home_page(p_seed text) returns jsonb language sql stable set search_path = public as $$
  with shuffled as materialized (
    select b.*, md5(b.id || p_seed) as luck from board_list b where not b.pending and b.image_ink is not null
  ), highlights as materialized (
    select * from (select *, row_number() over (partition by opinion_count > 0 order by luck) as place from shuffled) placed where place <= 4
  ), picks as (
    select distinct on (type) * from shuffled where id not in (select id from highlights) order by type,luck
  ), latest as (
    select * from (select distinct on (board_id) board_id,user_id,created_at,id from opinions
      where board_id in (select id from boards where status = 'approved') order by board_id,created_at desc,id) newest order by created_at desc,id limit 6
  ), quoted as (
    select h.place, h.opinion_count = 0 as is_unrated, jsonb_build_object('board',to_jsonb(h) - 'luck' - 'place',
      'best',(select to_jsonb(c) from opinion_cards(p_board_id => h.id) c where c.text <> '' order by c.votes desc,c.created_at desc,c.id limit 1)) as highlight from highlights h
  )
  select jsonb_build_object('highlight',(select highlight from quoted order by place,is_unrated limit 1),
    'highlights',(select coalesce(jsonb_agg(highlight order by place,is_unrated),'[]') from quoted),
    'picks',(select coalesce(jsonb_agg(to_jsonb(p) - 'luck' order by p.luck),'[]') from picks p),
    'latest',(select coalesce(jsonb_agg(jsonb_build_object('board',to_jsonb(b),'opinion',to_jsonb(c)) order by l.created_at desc,l.id),'[]')
      from latest l join board_list b on b.id = l.board_id, opinion_cards(p_board_id => l.board_id,p_user_id => l.user_id) c))
$$;
