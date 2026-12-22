-- Create or replace the caller's opinion on a board, atomically.
-- (board_id, user_id) is the opinion's identity, so posting and editing are the same write.
-- security invoker: RLS still decides what the caller may touch.
create function save_opinion(p_board_id uuid, p_text text, p_scores jsonb, p_tags jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into opinions (board_id, user_id, text)
  values (p_board_id, auth.uid(), p_text)
  on conflict (board_id, user_id) do update set text = excluded.text
  returning id into v_id;

  delete from opinion_scores where opinion_id = v_id;
  insert into opinion_scores (opinion_id, criterion, value)
  select v_id, key, value::numeric from jsonb_each_text(p_scores);

  delete from opinion_tags where opinion_id = v_id;
  insert into opinion_tags (opinion_id, tag_type, value)
  select v_id, t.key, v.value
  from jsonb_each(p_tags) t, jsonb_array_elements_text(t.value) v;

  return v_id;
end;
$$;

revoke execute on function save_opinion(uuid, text, jsonb, jsonb) from public, anon;
grant execute on function save_opinion(uuid, text, jsonb, jsonb) to authenticated;
