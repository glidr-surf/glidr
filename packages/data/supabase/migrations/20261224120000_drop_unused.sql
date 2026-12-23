alter table opinions drop column wallet_signature;

drop policy "boards: anyone reads approved" on boards;
create policy "boards: anyone reads approved" on boards for select using (status = 'approved');
drop policy "boards: admin update" on boards;
drop policy "boards: admin delete" on boards;

drop policy "shapers: anyone reads approved" on shapers;
create policy "shapers: anyone reads approved" on shapers for select using (status = 'approved');
drop policy "shapers: admin update" on shapers;
drop policy "shapers: admin delete" on shapers;

drop function is_admin();
