insert into storage.buckets (id, name, public, file_size_limit)
values ('materials', 'materials', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "Users can view own materials files" on storage.objects;
create policy "Users can view own materials files" on storage.objects
for select to authenticated
using (bucket_id = 'materials' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can upload own materials files" on storage.objects;
create policy "Users can upload own materials files" on storage.objects
for insert to authenticated
with check (bucket_id = 'materials' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can delete own materials files" on storage.objects;
create policy "Users can delete own materials files" on storage.objects
for delete to authenticated
using (bucket_id = 'materials' and (storage.foldername(name))[1] = auth.uid()::text);
