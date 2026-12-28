create function glidr_private.current_login() returns boolean
language sql security definer set search_path = '' as $$
  select exists (select from auth.users where id = auth.uid() for key share)
$$;
revoke all on function glidr_private.current_login() from public, anon;
grant execute on function glidr_private.current_login() to authenticated;
create policy "profiles: current login" on profiles as restrictive for insert to authenticated
  with check ((select glidr_private.current_login()));
create policy "uploads: current login" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'images' or (select glidr_private.current_login()));

create or replace function glidr_private.screen_post() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  body text;
begin
  if tg_table_name = 'profiles' then body := concat_ws(' ',new.username,new.height,new.weight);
  elsif glidr_private.restricted('surfer',auth.uid()) then raise exception 'Posting is suspended. Contact Glidr to appeal.';
  elsif tg_table_name = 'opinion_tags' then body := new.value;
  elsif tg_table_name in ('opinions','fin_opinions') then body := new.text;
  end if;
  if length(body) > 500 or body ~* '(https?://|www\.|[^[:space:]@]+@[^[:space:]@]+\.|\m(kill yourself|kys|rape you|nudes|porn|faggot|nigger)\M)' then
    raise exception 'Remove links, contact details or abusive language and keep it under 500 characters.';
  end if;
  return new;
end;
$$;
