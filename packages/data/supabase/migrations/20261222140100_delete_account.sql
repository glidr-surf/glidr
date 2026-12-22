-- Permanently delete the calling user: login, profile, opinions, votes and follows.
-- Boards, shapers and board photos they added stay in the catalogue, unattributed.
-- Avatar files are removed by the client through the Storage API first
-- (storage.objects cannot be deleted via SQL).
create function delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;

  delete from public.images
  where (owner_type = 'profile' and owner_id = v_uid)
     or (owner_type = 'opinion' and owner_id in (select id from public.opinions where user_id = v_uid));
  update public.images set uploaded_by = null where uploaded_by = v_uid;
  update public.boards set submitted_by = null where submitted_by = v_uid;
  update public.shapers set submitted_by = null where submitted_by = v_uid;

  delete from public.opinion_votes where user_id = v_uid;
  delete from public.opinions where user_id = v_uid;
  delete from public.follows where follower_id = v_uid or following_id = v_uid;
  delete from public.profiles where id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

revoke execute on function delete_account() from public, anon;
grant execute on function delete_account() to authenticated;
