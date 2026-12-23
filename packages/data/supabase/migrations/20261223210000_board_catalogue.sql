-- Room for the full catalogue: every stock size of a model, and the maker's page it came from.
-- boards.length/width/thickness/volume stay the one standard size; stock_sizes holds them all as
-- [[length, width, thickness, volume|null], ...] in decimal inches and litres, shortest first.
alter table boards
  add column stock_sizes jsonb,
  add column source_url text;

-- Lower case, no accents, no punctuation: "RNF '96" -> "rnf 96".
create or replace function search_text(value text)
returns text
language sql
immutable
as $$
  select regexp_replace(
    translate(lower(value), 'áàâäãåāéèêëēíìîïīóòôöõōúùûüūñç-/', 'aaaaaaaeeeeeiiiiioooooouuuuunc  '),
    '[^a-z0-9 ]', '', 'g');
$$;

-- One row per approved board with everything a list shows, so clients can search, rank and page
-- in the database instead of loading every board and passing thousands of ids back.
create view board_list with (security_invoker = true) as
select
  b.id, b.name, b.shaper_id, s.name as shaper, b.type,
  b.length, b.width, b.thickness, b.volume, b.stock_sizes, b.source_url, b.verdict,
  st.avg_rating, coalesce(st.opinion_count, 0) as opinion_count, st.buy_again_percent, st.top_vibe_tag,
  i.id as image_id, i.path as image_path,
  -- The second copy has no spaces, so "cimid" finds "CI Mid".
  search_text(b.name || ' ' || s.name) || ' ' || replace(search_text(b.name || s.name), ' ', '') as search
from boards b
join shapers s on s.id = b.shaper_id
-- "offset 0" makes Postgres look ratings up per board. Joined directly, a stale row estimate (right
-- after a bulk import) had it recompute every board's ratings for every row and time out.
left join lateral (select * from board_stats where board_id = b.id offset 0) st on true
left join lateral (
  select id, path from images
  where owner_type = 'board' and owner_id = b.id
  order by position limit 1
) i on true
where b.status = 'approved';

grant select on board_list to anon, authenticated;
