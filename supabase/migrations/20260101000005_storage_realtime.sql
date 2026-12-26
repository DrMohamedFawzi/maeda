-- مائدة: الصور والبث الفوري.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 3145728, array['image/webp','image/jpeg','image/png'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- المسار {restaurant_id}/{uuid}.webp — أول جزء يحدد المالك. لا SVG لأنه قد يحمل سكربت.
create function app.can_write_image(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_name !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg|png)$' then return false; end if;
  return app.wide_rank(split_part(p_name, '/', 1)::uuid) >= 3;
end $$;
grant execute on function app.can_write_image(text) to authenticated;

create policy "menu images add" on storage.objects for insert to authenticated
  with check (bucket_id = 'menu-images' and app.can_write_image(name));
create policy "menu images read" on storage.objects for select to authenticated
  using (bucket_id = 'menu-images' and app.can_write_image(name));
create policy "menu images remove" on storage.objects for delete to authenticated
  using (bucket_id = 'menu-images' and app.can_write_image(name));

-- قناة الفرع خاصة: لا يستمع إليها إلا أعضاء الفرع، ولا يبث فيها أحد من المتصفح.
create function app.can_listen(p_topic text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_topic !~ '^branch:[0-9a-f-]{36}$' then return false; end if;
  return app.branch_rank(split_part(p_topic, ':', 2)::uuid) >= 1;
end $$;
grant execute on function app.can_listen(text) to authenticated;

create policy "branch members listen" on realtime.messages for select to authenticated
  using (extension = 'broadcast' and app.can_listen((select realtime.topic())));
