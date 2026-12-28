create index boards_unapproved on boards (id) where status <> 'approved';
create index fins_unapproved on fins (id) where status <> 'approved';
create index if not exists opinions_by_surfer on opinions (user_id);

create function glidr_private.hidden_boards() returns uuid[]
language plpgsql stable security definer set search_path = '' as $$
begin
  return array(select id from public.boards where status <> 'approved' and not coalesce(status = 'pending' and submitted_by = auth.uid(), false));
end;
$$;

create function glidr_private.hidden_fins() returns uuid[]
language plpgsql stable security definer set search_path = '' as $$
begin
  return array(select id from public.fins where status <> 'approved' and not coalesce(status = 'pending' and submitted_by = auth.uid(), false));
end;
$$;

create function glidr_private.hidden_surfers() returns uuid[]
language plpgsql stable security definer set search_path = '' as $$
begin
  return array(
    select blocked_id from public.blocks where user_id = auth.uid()
    union select target_id from glidr_private.restrictions where kind = 'surfer' and target_id is distinct from auth.uid()
  );
end;
$$;

create function glidr_private.hidden_opinions() returns uuid[]
language plpgsql stable security definer set search_path = '' as $$
begin
  return array(
    select id from public.opinions where user_id = any (glidr_private.hidden_surfers())
    union select id from public.opinions where board_id = any (glidr_private.hidden_boards())
    union select o.id from glidr_private.restrictions r join public.opinions o on o.id = r.target_id where r.kind = 'board' and o.user_id is distinct from auth.uid()
  );
end;
$$;

create function glidr_private.hidden_fin_opinions() returns uuid[]
language plpgsql stable security definer set search_path = '' as $$
begin
  return array(
    select id from public.fin_opinions where user_id = any (glidr_private.hidden_surfers())
    union select id from public.fin_opinions where fin_id = any (glidr_private.hidden_fins())
    union select o.id from glidr_private.restrictions r join public.fin_opinions o on o.id = r.target_id where r.kind = 'fin' and o.user_id is distinct from auth.uid()
  );
end;
$$;

revoke all on function glidr_private.hidden_boards(), glidr_private.hidden_fins(), glidr_private.hidden_surfers(), glidr_private.hidden_opinions(), glidr_private.hidden_fin_opinions() from public;
grant execute on function glidr_private.hidden_boards(), glidr_private.hidden_fins(), glidr_private.hidden_surfers(), glidr_private.hidden_opinions(), glidr_private.hidden_fin_opinions() to anon, authenticated;

alter policy "opinions: safety" on opinions using (id <> all ((select glidr_private.hidden_opinions())::uuid[]));
alter policy "opinions: visible listing" on opinions
  using (board_id <> all ((select glidr_private.hidden_boards())::uuid[])) with check (exists (select from boards b where b.id = board_id));
alter policy "fin opinions: safety" on fin_opinions using (id <> all ((select glidr_private.hidden_fin_opinions())::uuid[]));
alter policy "fin opinions: visible listing" on fin_opinions
  using (fin_id <> all ((select glidr_private.hidden_fins())::uuid[])) with check (exists (select from fins f where f.id = fin_id));
alter policy "scores: visible opinion" on opinion_scores
  using (opinion_id <> all ((select glidr_private.hidden_opinions())::uuid[])) with check (exists (select from opinions o where o.id = opinion_id));
alter policy "tags: visible opinion and fin" on opinion_tags
  using (opinion_id <> all ((select glidr_private.hidden_opinions())::uuid[]) and (tag_type <> 'fin' or value <> all ((select glidr_private.hidden_fins())::text[])))
  with check (exists (select from opinions o where o.id = opinion_id) and (tag_type <> 'fin' or exists (select from fins f where f.id::text = value)));
alter policy "votes: visible opinion" on opinion_votes
  using (opinion_id <> all ((select glidr_private.hidden_opinions())::uuid[])) with check (exists (select from opinions o where o.id = opinion_id));
alter policy "wishes: visible listing" on wishes
  using (board_id <> all ((select glidr_private.hidden_boards())::uuid[])) with check (exists (select from boards b where b.id = board_id));
