create function catalogue(p_known text default '') returns jsonb
language sql stable set search_path = public
as $$
  with everything as materialized (
    select jsonb_build_object(
      'boards', (
        select coalesce(jsonb_agg(
          jsonb_strip_nulls(to_jsonb(b) - array['source_url', 'verdict', 'buy_again_percent', 'top_vibe_tag', 'search'])
          order by b.opinion_count desc, b.avg_rating desc nulls last, b.image_ink nulls last, b.name, b.id
        ), '[]') from board_list b
      ),
      'fins', (
        select coalesce(jsonb_agg(
          jsonb_strip_nulls(to_jsonb(f) - array['source_url', 'search'])
          order by f.opinion_count desc, f.rider_count desc, f.avg_rating desc nulls last, f.id
        ), '[]') from fin_list f
      )
    ) as lists
  ),
  versioned as (select lists, md5(lists::text) as version from everything)
  select case when version = p_known then jsonb_build_object('version', version) else lists || jsonb_build_object('version', version) end
  from versioned
$$;

create or replace function board_facts(p_board_id uuid) returns jsonb
language sql stable set search_path = public
as $$
  with said as materialized (select id from opinions where board_id = p_board_id),
  scores as materialized (select s.criterion, s.value from said join opinion_scores s on s.opinion_id = said.id),
  tags as materialized (select t.opinion_id, t.tag_type, t.value from said join opinion_tags t on t.opinion_id = said.id),
  common as (
    select tag_type, value, count(*) as uses, row_number() over (partition by tag_type order by count(*) desc, value) as place
    from tags where tag_type in ('fin_setup', 'quiver_role', 'wave_quality', 'vibe_tag') group by tag_type, value
  )
  select jsonb_build_object(
    'buy_again', (select jsonb_build_object('yes', count(*) filter (where value = 1), 'asked', count(*)) from scores where criterion = 'buy_again'),
    'rides', (
      select coalesce(jsonb_object_agg(criterion, chosen), '{}') from (
        select criterion, jsonb_agg(value order by value) as chosen from scores
        where criterion in ('speed', 'manoeuvrability', 'paddle_power') group by criterion
      ) scored
    ),
    'waves', (
      select coalesce(jsonb_object_agg(value, share), '{}') from (
        select value, round(count(*)::numeric / (select count(distinct opinion_id) from tags where tag_type = 'wave_size'), 3) as share
        from tags where tag_type = 'wave_size' group by value
      ) ridden
    ),
    'lengths', (select coalesce(jsonb_agg(distinct value), '[]') from tags where tag_type = 'board_length'),
    'fins', (select coalesce(jsonb_agg(value order by place), '[]') from common where tag_type = 'fin_setup' and place <= 2),
    'roles', (select coalesce(jsonb_agg(value order by place), '[]') from common where tag_type = 'quiver_role' and place <= 2),
    'conditions', (select coalesce(jsonb_agg(value order by place), '[]') from common where tag_type = 'wave_quality' and place <= 2),
    'vibes', (select coalesce(jsonb_agg(value order by place), '[]') from common where tag_type = 'vibe_tag' and place <= 1)
  )
$$;
