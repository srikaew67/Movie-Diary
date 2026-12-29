-- Private storage bucket and allowlisted object policies for diary photos and posters.

insert into storage.buckets (id, name, public)
values ('diary-media', 'diary-media', false)
on conflict (id) do nothing;

create policy diary_media_select on storage.objects
  for select to authenticated
  using (bucket_id = 'diary-media' and public.is_allowed_user());

create policy diary_media_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'diary-media' and public.is_allowed_user());

create policy diary_media_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'diary-media' and public.is_allowed_user());
