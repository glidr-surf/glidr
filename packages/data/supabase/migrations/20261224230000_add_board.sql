create function add_board(p_name text, p_shaper text, p_type text) returns uuid
language plpgsql security invoker set search_path = public
as $$
declare
  v_name constant text := trim(p_name);
  v_shaper constant text := trim(p_shaper);
  v_shaper_id uuid;
  v_board_id uuid;
begin
  if v_name = '' or v_shaper = '' then raise exception 'A board needs a name and a shaper'; end if;
  insert into shapers (name, status) values (v_shaper, 'approved') on conflict do nothing;
  select id into v_shaper_id from shapers where lower(name) = lower(v_shaper);
  insert into boards (name, shaper_id, type, status) values (v_name, v_shaper_id, p_type, 'approved') on conflict do nothing;
  select id into v_board_id from boards where shaper_id = v_shaper_id and lower(name) = lower(v_name);
  return v_board_id;
end;
$$;

revoke execute on function add_board(text, text, text) from public, anon;
grant execute on function add_board(text, text, text) to authenticated;
