create or replace function landing_stats()
returns table (total_opinions int, total_shapers int, magic_boards int)
language sql
stable
security definer
set search_path = public
as $$
  select
    (select count(*)::int from opinions),
    (select count(*)::int from shapers where status = 'approved'),
    (select count(distinct o.board_id)::int
       from opinions o
       join opinion_scores os
         on os.opinion_id = o.id
        and os.criterion = 'overall_rating'
        and os.value = 5);
$$;

grant execute on function landing_stats() to anon, authenticated;
