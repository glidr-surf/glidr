alter table boards
  add column stock_sizes jsonb,
  add column source_url text;

create or replace function search_text(value text)
returns text
language sql
immutable
as $$
  select regexp_replace(
    translate(lower(value), 'áàâäãåāéèêëēíìîïīóòôöõōúùûüūñç-/', 'aaaaaaaeeeeeiiiiioooooouuuuunc  '),
    '[^a-z0-9 ]', '', 'g');
$$;

create view board_list with (security_invoker = true) as
select
  b.id, b.name, b.shaper_id, s.name as shaper, b.type,
  b.length, b.width, b.thickness, b.volume, b.stock_sizes, b.source_url, b.verdict,
  st.avg_rating, coalesce(st.opinion_count, 0) as opinion_count, st.buy_again_percent, st.top_vibe_tag,
  i.id as image_id, i.path as image_path,
  search_text(b.name || ' ' || s.name) || ' ' || replace(search_text(b.name || s.name), ' ', '') as search
from boards b
join shapers s on s.id = b.shaper_id
left join lateral (select * from board_stats where board_id = b.id offset 0) st on true
left join lateral (
  select id, path from images
  where owner_type = 'board' and owner_id = b.id
  order by position limit 1
) i on true
where b.status = 'approved';

grant select on board_list to anon, authenticated;
