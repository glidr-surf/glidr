create function shelf(p_known text default '') returns jsonb
language sql stable set search_path = public
as $$
  with board as materialized (select * from board_list),
  fin as materialized (select * from fin_list),
  lists as materialized (
    select jsonb_build_object(
      'boards', (
        select coalesce(jsonb_agg(
          jsonb_strip_nulls(to_jsonb(b) - array['source_url', 'verdict', 'buy_again_percent', 'top_vibe_tag', 'search', 'avg_rating', 'controversy']) || '{"opinion_count": 0}'
          order by b.image_ink nulls last, b.name, b.id
        ), '[]') from board b
      ),
      'fins', (
        select coalesce(jsonb_agg(
          jsonb_strip_nulls(to_jsonb(f) - array['source_url', 'search', 'avg_rating']) || '{"opinion_count": 0, "rider_count": 0}' order by f.id
        ), '[]') from fin f
      )
    ) as everything
  ),
  versioned as (select everything, md5(everything::text) as version from lists)
  select case when version = p_known then '{}' else everything end || jsonb_build_object(
    'version', version,
    'scores', jsonb_build_object(
      'boards', (
        select coalesce(jsonb_object_agg(id, jsonb_build_object('avg_rating', avg_rating, 'opinion_count', opinion_count, 'controversy', controversy)), '{}')
        from board where opinion_count > 0
      ),
      'fins', (
        select coalesce(jsonb_object_agg(id, jsonb_build_object('avg_rating', avg_rating, 'opinion_count', opinion_count, 'rider_count', rider_count)), '{}')
        from fin where opinion_count > 0 or rider_count > 0
      )
    )
  ) from versioned
$$;
