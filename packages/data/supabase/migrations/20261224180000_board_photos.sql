alter table images add column ink text check (ink in ('red', 'blue', 'yellow'));
drop function landing_stats();

drop function save_image(text, uuid, text);
create function save_image(p_owner_type text, p_owner_id uuid, p_path text, p_ink text default null)
returns void
language sql
security invoker
set search_path = public
as $$
  delete from images where owner_type = p_owner_type and owner_id = p_owner_id and (uploaded_by = auth.uid() or owner_type = 'profile');
  insert into images (owner_type, owner_id, path, position, uploaded_by, ink)
  select p_owner_type, p_owner_id, p_path, coalesce(max(position) + 1, 0), auth.uid(), p_ink
  from images where owner_type = p_owner_type and owner_id = p_owner_id;
$$;

revoke execute on function save_image(text, uuid, text, text) from public, anon;
grant execute on function save_image(text, uuid, text, text) to authenticated;

create or replace view board_list with (security_invoker = true) as
select
  b.id, b.name, b.shaper_id, s.name as shaper, b.type,
  b.length, b.width, b.thickness, b.volume, b.stock_sizes, b.source_url, b.verdict,
  st.avg_rating, coalesce(st.opinion_count, 0) as opinion_count, st.buy_again_percent, st.top_vibe_tag,
  i.id as image_id, i.path as image_path,
  search_text(b.name || ' ' || s.name) || ' ' || replace(search_text(b.name || s.name), ' ', '') as search,
  i.ink as image_ink, i.uploaded_by as image_by, p.username as image_by_name
from boards b
join shapers s on s.id = b.shaper_id
left join lateral (select * from board_stats where board_id = b.id offset 0) st on true
left join lateral (
  select * from (
    select id, path, ink, uploaded_by, owner_type, position, created_at from images
    where owner_type = 'board' and owner_id = b.id
    union all
    select im.id, im.path, im.ink, im.uploaded_by, im.owner_type, im.position, im.created_at
    from opinions o join images im on im.owner_type = 'opinion' and im.owner_id = o.id
    where o.board_id = b.id
  ) photos
  order by ink is null, owner_type, position, created_at limit 1
) i on true
left join profiles p on p.id = i.uploaded_by
where b.status = 'approved';

update images set path = 'board/' || owner_id || '/cutout.webp', ink = cutout.ink
from (values
  ('20000000-0000-0000-0000-000000000001'::uuid, 'red'),
  ('20000000-0000-0000-0000-000000000002', 'blue'),
  ('20000000-0000-0000-0000-000000000003', 'blue'),
  ('20000000-0000-0000-0000-000000000004', 'red'),
  ('20000000-0000-0000-0000-000000000005', 'blue'),
  ('20000000-0000-0000-0000-000000000006', 'red'),
  ('20000000-0000-0000-0000-000000000007', 'yellow'),
  ('20000000-0000-0000-0000-000000000008', 'blue'),
  ('20000000-0000-0000-0000-000000000009', 'blue'),
  ('20000000-0000-0000-0000-00000000000a', 'yellow'),
  ('20000000-0000-0000-0000-00000000000b', 'red'),
  ('20000000-0000-0000-0000-00000000000c', 'red'),
  ('20000000-0000-0000-0000-00000000000d', 'red'),
  ('20000000-0000-0000-0000-00000000000e', 'yellow'),
  ('20000000-0000-0000-0000-00000000000f', 'blue'),
  ('20000000-0000-0000-0000-000000000010', 'blue')
) as cutout (board_id, ink)
where owner_type = 'board' and owner_id = cutout.board_id and uploaded_by is null;
