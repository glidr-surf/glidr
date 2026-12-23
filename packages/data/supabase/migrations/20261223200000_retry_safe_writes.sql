create unique index profiles_username_key_ci on profiles (lower(username));
create unique index shapers_name_key_ci on shapers (lower(name));
create unique index boards_name_key_ci on boards (shaper_id, lower(name));

alter table opinion_scores add constraint opinion_scores_in_range check (
  case criterion
    when 'overall_rating' then value between 1 and 5
    when 'buy_again' then value in (0, 1)
    else value between 1 and 10
  end
);

drop policy "images: auth insert own" on images;
create policy "images: insert own" on images for insert with check (
  uploaded_by = auth.uid()
  and case owner_type
    when 'profile' then owner_id = auth.uid()
    when 'opinion' then exists (select 1 from opinions o where o.id = owner_id and o.user_id = auth.uid())
    else true
  end
);
drop policy "images: delete own" on images;
create policy "images: delete own" on images for delete using (
  uploaded_by = auth.uid() or (owner_type = 'profile' and owner_id = auth.uid())
);

create function save_image(p_owner_type text, p_owner_id uuid, p_path text)
returns void
language sql
security invoker
set search_path = public
as $$
  delete from images where owner_type = p_owner_type and owner_id = p_owner_id and (uploaded_by = auth.uid() or owner_type = 'profile');
  insert into images (owner_type, owner_id, path, position, uploaded_by)
  select p_owner_type, p_owner_id, p_path, coalesce(max(position) + 1, 0), auth.uid()
  from images where owner_type = p_owner_type and owner_id = p_owner_id;
$$;

revoke execute on function save_image(text, uuid, text) from public, anon;
grant execute on function save_image(text, uuid, text) to authenticated;
