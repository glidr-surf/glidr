create schema if not exists extensions;
grant usage on schema extensions to anon, authenticated, service_role;
create extension if not exists fuzzystrmatch with schema extensions;

create function letters_of(p_word text) returns text
language sql immutable
as $$ select string_agg(letter, '' order by letter) from unnest(string_to_array(p_word, null)) letter $$;

create function sounds_like(p_word text, p_text text) returns boolean
language sql immutable set search_path = extensions, public
as $$
  select exists (
    select 1 from unnest(string_to_array(p_text, ' ')) token,
      lateral (select case when length(p_word) < 3 then 0 when length(p_word) < 5 then 1 else 2 end as slips) allowed
    where levenshtein_less_equal(p_word, left(token, 100), slips) <= slips
      or length(p_word) > 3 and length(token) > length(p_word) and levenshtein_less_equal(p_word, left(token, length(p_word)), 1) <= 1
      or length(p_word) > 2 and length(token) = length(p_word) and levenshtein_less_equal(p_word, token, 2) = 2 and letters_of(p_word) = letters_of(token)
  )
$$;

create function search_words(p_search text) returns text[]
language sql immutable set search_path = public
as $$
  select coalesce(array_agg(left(word, 100)), '{}') from unnest(string_to_array(search_text(normalize(p_search, NFC)), ' ')) word where word <> ''
$$;

create or replace function find_boards(
  p_search text default '',
  p_length numrange default '(,)',
  p_width numrange default '(,)',
  p_thickness numrange default '(,)',
  p_volume numrange default '(,)'
) returns setof board_list
language sql stable set search_path = public
as $$
  with named as materialized (
    select b.id, search_text(b.name || ' ' || s.name) || ' ' || replace(search_text(b.name || s.name), ' ', '') as search
    from boards b join shapers s on s.id = b.shaper_id where b.status = 'approved'
  ),
  exact as materialized (
    select id from named where not exists (select 1 from unnest(search_words(p_search)) word where search not like '%' || word || '%')
  ),
  found as materialized (
    select id from exact
    union all
    select id from named
    where not exists (select 1 from exact)
      and not exists (select 1 from unnest(search_words(p_search)) word where search not like '%' || word || '%' and not sounds_like(word, search))
  )
  select b.* from found join board_list b on b.id = found.id
  where exists (
    select 1 from jsonb_array_elements(
      coalesce(nullif(b.stock_sizes, '[]'), jsonb_build_array(jsonb_build_array(b.length, b.width, b.thickness, b.volume)))
    ) size
    where measures(size ->> 0, p_length) and measures(size ->> 1, p_width)
      and measures(size ->> 2, p_thickness) and measures(size ->> 3, p_volume)
  )
$$;

create or replace function find_fins(p_search text default '') returns setof fin_list
language sql stable set search_path = public
as $$
  with exact as materialized (
    select f.id from fin_list f where not exists (select 1 from unnest(search_words(p_search)) word where f.search not like '%' || word || '%')
  )
  select f.* from fin_list f
  where f.id in (select id from exact)
    or not exists (select 1 from exact)
      and not exists (select 1 from unnest(search_words(p_search)) word where f.search not like '%' || word || '%' and not sounds_like(word, f.search))
$$;
