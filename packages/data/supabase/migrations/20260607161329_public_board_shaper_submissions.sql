drop policy "shapers: authenticated insert as pending" on shapers;
create policy "shapers: authenticated insert" on shapers
  for insert with check (auth.uid() is not null);

drop policy "boards: authenticated insert as pending" on boards;
create policy "boards: authenticated insert" on boards
  for insert with check (auth.uid() is not null);
