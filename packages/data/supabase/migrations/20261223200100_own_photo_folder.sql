drop policy "images bucket: authenticated upload" on storage.objects;
create policy "images bucket: authenticated upload" on storage.objects for insert with check (
  bucket_id = 'images'
  and auth.uid() is not null
  and (split_part(name, '/', 1) <> 'profile' or split_part(name, '/', 2) = auth.uid()::text)
);

drop policy "images bucket: owner update" on storage.objects;
create policy "images bucket: owner update" on storage.objects for update using (
  bucket_id = 'images' and owner = auth.uid()
) with check (
  bucket_id = 'images'
  and owner = auth.uid()
  and (split_part(name, '/', 1) <> 'profile' or split_part(name, '/', 2) = auth.uid()::text)
);
