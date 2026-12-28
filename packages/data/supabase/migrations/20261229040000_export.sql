create policy "legacy photos: read own" on storage.objects for select to authenticated using (
  bucket_id = 'board-images' and coalesce(owner_id, owner::text) = (select auth.uid())::text
);
drop policy "images bucket: owner delete" on storage.objects;
create policy "account photos: delete own" on storage.objects for delete to authenticated using (
  bucket_id in ('images', 'board-images') and coalesce(owner_id, owner::text) = (select auth.uid())::text
);

create function glidr_private.account_photo_paths() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'photos', coalesce(jsonb_agg(name order by name) filter (where bucket_id = 'images'), '[]'),
    'legacy_photos', coalesce(jsonb_agg(name order by name) filter (where bucket_id = 'board-images'), '[]')
  ) from storage.objects where bucket_id in ('images', 'board-images') and coalesce(owner_id, owner::text) = (select auth.uid())::text
$$;
revoke all on function glidr_private.account_photo_paths() from public, anon, authenticated;

create function public.begin_account_deletion(p_account_id uuid default auth.uid()) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_account_id then
    raise insufficient_privilege using message = 'Sign in to the account you want to delete';
  end if;
  delete from public.images where uploaded_by = (select auth.uid());
  return glidr_private.account_photo_paths();
end;
$$;
revoke all on function public.begin_account_deletion(uuid) from public, anon;
grant execute on function public.begin_account_deletion(uuid) to authenticated;

create function public.export_account() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  account jsonb;
begin
  select jsonb_build_object('id', id, 'email', email, 'created_at', created_at, 'updated_at', updated_at,
    'email_confirmed_at', email_confirmed_at, 'last_sign_in_at', last_sign_in_at)
    into account from auth.users where id = me;
  if account is null then raise insufficient_privilege using message = 'Sign in to export your account'; end if;

  return (
    with board_names as not materialized (
      select b.id, b.name as board_name, s.name as shaper_name from public.boards b
      join public.shapers s on s.id = b.shaper_id
      where (b.status = 'approved' or b.submitted_by = me) and (s.status = 'approved' or s.submitted_by = me)
    ), fin_names as not materialized (
      select id, name as fin_name, maker from public.fins where status = 'approved' or submitted_by = me
    )
    select glidr_private.account_photo_paths() || jsonb_build_object(
      'account', account,
      'profile', (select to_jsonb(p) || jsonb_build_object('height', z.height, 'weight', z.weight)
        from public.profiles p left join public.profile_sizes z on z.user_id = p.id where p.id = me),
      'identities', array(select to_jsonb(i) from public.user_identities i where i.profile_id = me),
      'waitlist', array(select to_jsonb(w) from public.waitlist w where lower(trim(w.email)) = lower(account ->> 'email')),
      'opinions', array(
        select to_jsonb(o) || jsonb_build_object('owned', q.owned, 'board_name', b.board_name, 'shaper_name', b.shaper_name,
          'scores', coalesce((select jsonb_object_agg(s.criterion, s.value) from public.opinion_scores s where s.opinion_id = o.id), '{}'),
          'tags', coalesce((select jsonb_object_agg(t.tag_type, t.chosen) from (
            select tag_type, jsonb_agg(value order by value) as chosen from public.opinion_tags where opinion_id = o.id group by tag_type
          ) t), '{}'),
          'favourite_fins', array(select to_jsonb(f) from public.opinion_tags t join fin_names f on f.id::text = t.value where t.opinion_id = o.id and t.tag_type = 'fin')
        ) from public.opinions o left join board_names b on b.id = o.board_id
        left join public.opinion_ownership q on q.opinion_id = o.id where o.user_id = me order by o.created_at, o.id
      ),
      'fin_opinions', array(select to_jsonb(o) || jsonb_build_object('fin_name', f.fin_name, 'maker', f.maker)
        from public.fin_opinions o left join fin_names f on f.id = o.fin_id where o.user_id = me order by o.created_at, o.id),
      'votes', array(select to_jsonb(v) || jsonb_build_object('board_name', b.board_name, 'shaper_name', b.shaper_name)
        from public.opinion_votes v join public.opinions o on o.id = v.opinion_id left join board_names b on b.id = o.board_id where v.user_id = me),
      'follows', array(select to_jsonb(f) from public.follows f where f.follower_id = me),
      'wishes', array(select to_jsonb(w) || jsonb_build_object('board_name', b.board_name, 'shaper_name', b.shaper_name)
        from public.wishes w left join board_names b on b.id = w.board_id where w.user_id = me),
      'images', array(select to_jsonb(i) from public.images i where i.uploaded_by = me or (i.owner_type = 'profile' and i.owner_id = me)
        or (i.owner_type = 'opinion' and i.owner_id in (select id from public.opinions where user_id = me))),
      'boards', array(select to_jsonb(b) || jsonb_build_object('shaper_name', n.shaper_name)
        from public.boards b left join board_names n on n.id = b.id where b.submitted_by = me),
      'shapers', array(select to_jsonb(s) from public.shapers s where s.submitted_by = me),
      'fins', array(select to_jsonb(f) from public.fins f where f.submitted_by = me),
      'reports', array(select jsonb_build_object('kind', r.kind, 'user_id', r.user_id, 'target_id', r.target_id, 'reason', r.reason, 'created_at', r.created_at)
        from public.reports r where r.user_id = me),
      'blocks', array(select to_jsonb(b) from public.blocks b where b.user_id = me)
    )
  );
end;
$$;
revoke all on function public.export_account() from public, anon;
grant execute on function public.export_account() to authenticated;

create function public.delete_account(p_account_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null or me is distinct from p_account_id then
    raise insufficient_privilege using message = 'Sign in to the account you want to delete';
  end if;
  if exists (select 1 from jsonb_each(glidr_private.account_photo_paths()) where jsonb_array_length(value) > 0) then
    raise exception 'Your photos have not finished deleting. Please try again with the latest Glidr app.';
  end if;

  delete from public.waitlist where lower(trim(email)) = (select lower(email) from auth.users where id = me);
  delete from public.images where uploaded_by = me or (owner_type = 'profile' and owner_id = me)
    or (owner_type = 'opinion' and owner_id in (select id from public.opinions where user_id = me));
  delete from public.opinion_votes where user_id = me;
  delete from public.opinions where user_id = me;
  delete from public.follows where follower_id = me or following_id = me;
  update public.boards set submitted_by = null where submitted_by = me and status = 'approved';
  update public.shapers set submitted_by = null where submitted_by = me and status = 'approved';
  delete from public.profiles where id = me;
  delete from auth.users where id = me;
end;
$$;
revoke all on function public.delete_account(uuid) from public, anon;
grant execute on function public.delete_account(uuid) to authenticated;

create or replace function public.delete_account() returns void
language sql security invoker set search_path = ''
as $$
  select public.delete_account(auth.uid())
$$;
