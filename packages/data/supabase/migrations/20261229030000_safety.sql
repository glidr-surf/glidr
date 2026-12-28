create table blocks (
  user_id uuid not null references profiles(id) on delete cascade,
  blocked_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id),
  check (user_id <> blocked_id)
);
create table reports (
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('board','fin','surfer')),
  target_id uuid not null,
  reason text not null check (length(btrim(reason)) between 1 and 500 and reason ~ '[^[:space:]]'),
  created_at timestamptz not null default now(),
  primary key (user_id, kind, target_id)
);
create index reports_by_target on reports(kind, target_id);
alter table blocks enable row level security;
alter table reports enable row level security;
revoke all on blocks, reports from public, anon, authenticated;
grant select on blocks, reports to anon, authenticated;
create policy "blocks: own" on blocks for select using (user_id = (select auth.uid()));
create policy "reports: own" on reports for select using (user_id = (select auth.uid()));

create function set_blocked(p_id uuid, p_blocked boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_blocked then
    insert into public.blocks(user_id,blocked_id) values (auth.uid(),p_id) on conflict do nothing;
    delete from public.follows where follower_id = auth.uid() and following_id = p_id;
  elsif not p_blocked then
    delete from public.blocks where user_id = auth.uid() and blocked_id = p_id;
  else raise exception 'Choose block or unblock'; end if;
end;
$$;
create function blocked_surfers() returns table(id uuid, username text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username from public.blocks b join public.profiles p on p.id = b.blocked_id
  where b.user_id = auth.uid() order by p.username
$$;
create policy "follows: unblocked only" on follows as restrictive for insert with check (
  following_id not in (select blocked_id from blocks)
);

create function report_content(p_kind text, p_id uuid, p_reason text) returns void
language sql security invoker set search_path = '' as $$
  insert into public.reports(user_id,kind,target_id,reason) values (auth.uid(),p_kind,p_id,trim(p_reason))
  on conflict (user_id,kind,target_id) do nothing
$$;
grant insert(user_id,kind,target_id,reason) on reports to authenticated;
create policy "reports: visible targets" on reports for insert to authenticated with check (
  user_id = (select auth.uid()) and case kind
    when 'board' then exists (select from opinions o where o.id = target_id and o.user_id <> (select auth.uid()))
    when 'fin' then exists (select from fin_opinions o where o.id = target_id and o.user_id <> (select auth.uid()))
    when 'surfer' then exists (select from profiles p where p.id = target_id and p.id <> (select auth.uid()))
    else false end
);
revoke all on function set_blocked(uuid,boolean), blocked_surfers(), report_content(text,uuid,text) from public, anon;
grant execute on function set_blocked(uuid,boolean), blocked_surfers(), report_content(text,uuid,text) to authenticated;

create table glidr_private.restrictions (
  kind text not null check (kind in ('board','fin','surfer')),
  target_id uuid not null,
  primary key (kind,target_id)
);
create function glidr_private.restricted(p_kind text, p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from glidr_private.restrictions where kind = p_kind and target_id = p_id)
$$;
grant execute on function glidr_private.restricted(text,uuid) to anon, authenticated;
create policy "profiles: suspension" on profiles as restrictive for select using (
  id = (select auth.uid()) or not glidr_private.restricted('surfer',id)
);
create policy "opinions: safety" on opinions as restrictive for select using (
  user_id = (select auth.uid()) or (user_id not in (select blocked_id from blocks)
    and not glidr_private.restricted('surfer',user_id) and not glidr_private.restricted('board',id))
);
create policy "fin opinions: safety" on fin_opinions as restrictive for select using (
  user_id = (select auth.uid()) or (user_id not in (select blocked_id from blocks)
    and not glidr_private.restricted('surfer',user_id) and not glidr_private.restricted('fin',id))
);

create function glidr_private.screen_post() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  body text;
begin
  if glidr_private.restricted('surfer',auth.uid()) then raise exception 'Posting is suspended. Contact Glidr to appeal.'; end if;
  if tg_table_name = 'profiles' then body := concat_ws(' ',new.username,new.height,new.weight);
  elsif tg_table_name = 'opinion_tags' then body := new.value;
  elsif tg_table_name in ('opinions','fin_opinions') then body := new.text;
  end if;
  if length(body) > 500 or body ~* '(https?://|www\.|[^[:space:]@]+@[^[:space:]@]+\.|\m(kill yourself|kys|rape you|nudes|porn|faggot|nigger)\M)' then
    raise exception 'Remove links, contact details or abusive language and keep it under 500 characters.';
  end if;
  return new;
end;
$$;
create trigger screen_profile before insert or update on profiles for each row execute function glidr_private.screen_post();
create trigger screen_board_opinion before insert or update on opinions for each row execute function glidr_private.screen_post();
create trigger screen_fin_opinion before insert or update on fin_opinions for each row execute function glidr_private.screen_post();
create trigger screen_tags before insert or update on opinion_tags for each row execute function glidr_private.screen_post();
create trigger screen_photo before insert on images for each row execute function glidr_private.screen_post();
create trigger screen_vote before insert or update on opinion_votes for each row execute function glidr_private.screen_post();
create trigger screen_score before insert or update on opinion_scores for each row execute function glidr_private.screen_post();

create function glidr_private.forget_target() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.reports where kind = tg_argv[0] and target_id = old.id;
  delete from glidr_private.restrictions where kind = tg_argv[0] and target_id = old.id;
  return old;
end;
$$;
create trigger remove_board_reports after delete on opinions for each row execute function glidr_private.forget_target('board');
create trigger remove_fin_reports after delete on fin_opinions for each row execute function glidr_private.forget_target('fin');
create trigger remove_surfer_reports after delete on profiles for each row execute function glidr_private.forget_target('surfer');

create view report_queue with (security_invoker = true) as
select r.created_at, r.kind, r.target_id, r.reason, p.username, coalesce(o.text,f.text) as opinion, i.path as photo
from reports r
left join opinions o on r.kind = 'board' and r.target_id = o.id
left join fin_opinions f on r.kind = 'fin' and r.target_id = f.id
join profiles p on p.id = coalesce(o.user_id, f.user_id, r.target_id)
left join images i on i.owner_type = 'opinion' and i.owner_id = o.id;
revoke all on report_queue from public, anon, authenticated;
grant select on report_queue, reports to service_role;
create function moderate_report(p_kind text,p_id uuid,p_action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_action = 'dismiss' then null;
  elsif (p_kind = 'surfer' and p_action = 'suspend') or (p_kind in ('board','fin') and p_action = 'hide') then
    insert into glidr_private.restrictions values (p_kind,p_id) on conflict do nothing;
  elsif (p_kind = 'surfer' and p_action = 'reinstate') or (p_kind in ('board','fin') and p_action = 'restore') then
    delete from glidr_private.restrictions where kind = p_kind and target_id = p_id;
  else raise exception 'Choose a moderation action for this type of report'; end if;
  delete from public.reports where kind = p_kind and target_id = p_id;
end;
$$;
revoke all on function moderate_report(text,uuid,text) from public, anon, authenticated;
grant execute on function moderate_report(text,uuid,text) to service_role;
