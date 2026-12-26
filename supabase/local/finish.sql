-- واجهة عامة لفحص صلاحية رفع الصورة؛ في Supabase تقوم بها سياسات storage.objects
create function public.can_upload_image(p_name text) returns boolean language plpgsql stable security invoker as $$
begin return app.can_write_image(p_name); end $$;
grant execute on function public.can_upload_image(text) to authenticated;
