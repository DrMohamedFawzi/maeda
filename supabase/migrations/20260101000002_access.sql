-- مائدة: من يرى ماذا، ومن يكتب ماذا.

create function app.role_rank(r public.member_role) returns int
language sql immutable set search_path = '' as $$
  select case r when 'kitchen' then 1 when 'staff' then 2 when 'manager' then 3 when 'owner' then 4 end
$$;

-- رتبة المستخدم الحالي في فرع: 0 لغير العضو، 1 مطبخ، 2 كاشير، 3 مدير، 4 مالك
create function app.branch_rank(p_branch uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(max(app.role_rank(m.role)), 0)
  from public.branches b
  join public.restaurants r on r.id = b.restaurant_id and r.deleted_at is null
  join public.restaurant_members m on m.restaurant_id = b.restaurant_id
   and m.user_id = (select auth.uid()) and m.is_active
   and (m.branch_id is null or m.branch_id = b.id)
  where b.id = p_branch
$$;

-- رتبته في المطعم مهما كان فرعه (للقراءة)
create function app.restaurant_rank(p_restaurant uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(max(app.role_rank(m.role)), 0)
  from public.restaurant_members m
  join public.restaurants r on r.id = m.restaurant_id and r.deleted_at is null
  where m.restaurant_id = p_restaurant and m.user_id = (select auth.uid()) and m.is_active
$$;

-- رتبته على المطعم كله: مدير فرع واحد لا يملكها، فلا يغيّر قائمة بقية الفروع
create function app.wide_rank(p_restaurant uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(max(app.role_rank(m.role)), 0)
  from public.restaurant_members m
  join public.restaurants r on r.id = m.restaurant_id and r.deleted_at is null
  where m.restaurant_id = p_restaurant and m.user_id = (select auth.uid()) and m.is_active and m.branch_id is null
$$;

-- هل يحق للمستخدم إدارة عضو بهذا الدور والفرع؟ المدير لا يرقّي ولا يمس مديرًا آخر.
create function app.can_manage(p_restaurant uuid, p_role public.member_role, p_branch uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_role = 'owner' then false
    when app.wide_rank(p_restaurant) = 4 then true
    when p_role = 'manager' then false
    when app.wide_rank(p_restaurant) = 3 then true
    else p_branch is not null and app.branch_rank(p_branch) = 3
      and exists (select 1 from public.branches b where b.id = p_branch and b.restaurant_id = p_restaurant)
  end
$$;

create function app.can_see_profile(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.restaurant_members m
    where m.user_id = p_user and app.restaurant_rank(m.restaurant_id) >= 2)
$$;

create function app.can_see_order(p_order uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.orders o where o.id = p_order and app.branch_rank(o.branch_id) >= 2)
$$;

-- RLS على كل جدول دون استثناء
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- الزائر (anon) لا يصل لأي جدول. المنح أدناه للموظفين المسجلين، وبأعمدة محددة للكتابة.
grant select on public.profiles, public.restaurants, public.branches, public.restaurant_members,
  public.menu_categories, public.menu_items, public.modifier_groups, public.modifier_options,
  public.item_modifier_groups, public.branch_item_overrides, public.tables, public.orders,
  public.order_items, public.order_events, public.payments, public.audit_logs to authenticated;
grant select (id, restaurant_id, branch_id, email, role, status, expires_at, created_at)
  on public.invitations to authenticated;

grant update (full_name) on public.profiles to authenticated;
grant update (name, slug, description, city, logo_path, is_published, is_indexable) on public.restaurants to authenticated;
grant insert (restaurant_id, name, address, phone, timezone, opening_hours, tax_rate, prices_include_tax,
  allow_dine_in, allow_pickup, auto_accept, prep_minutes) on public.branches to authenticated;
grant update (name, address, phone, timezone, opening_hours, tax_rate, prices_include_tax, accepting_orders,
  allow_dine_in, allow_pickup, auto_accept, prep_minutes, is_active) on public.branches to authenticated;
grant insert (restaurant_id, name, position, available_from, available_to),
      update (name, position, available_from, available_to, deleted_at) on public.menu_categories to authenticated;
grant insert (restaurant_id, category_id, name, description, price, image_path, calories, tags, is_active, position),
      update (category_id, name, description, price, image_path, calories, tags, is_active, position, deleted_at)
  on public.menu_items to authenticated;
grant insert (restaurant_id, name, min_select, max_select), update (name, min_select, max_select), delete
  on public.modifier_groups to authenticated;
grant insert (restaurant_id, group_id, name, price_delta, is_available, position),
      update (name, price_delta, is_available, position), delete on public.modifier_options to authenticated;
grant insert, delete on public.item_modifier_groups to authenticated;
grant insert (branch_id, label, seats), update (label, seats, is_active) on public.tables to authenticated;

create policy read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or app.can_see_profile(id));
create policy write on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy read on public.restaurants for select to authenticated using (app.restaurant_rank(id) >= 1);
create policy write on public.restaurants for update to authenticated
  using (app.wide_rank(id) = 4) with check (app.wide_rank(id) = 4);

create policy read on public.branches for select to authenticated using (app.branch_rank(id) >= 1);
create policy add on public.branches for insert to authenticated with check (app.wide_rank(restaurant_id) = 4);
create policy write on public.branches for update to authenticated
  using (app.branch_rank(id) >= 3) with check (app.branch_rank(id) >= 3);

create policy read on public.restaurant_members for select to authenticated
  using (user_id = (select auth.uid()) or app.wide_rank(restaurant_id) >= 3
         or (branch_id is not null and app.branch_rank(branch_id) >= 3));
create policy read on public.invitations for select to authenticated
  using (app.wide_rank(restaurant_id) >= 3 or (branch_id is not null and app.branch_rank(branch_id) >= 3));

do $$ declare t text; begin
  foreach t in array array['menu_categories','menu_items','modifier_groups','modifier_options','item_modifier_groups'] loop
    execute format('create policy read on public.%I for select to authenticated using (app.restaurant_rank(restaurant_id) >= 1)', t);
    execute format('create policy add on public.%I for insert to authenticated with check (app.wide_rank(restaurant_id) >= 3)', t);
    execute format('create policy write on public.%I for update to authenticated using (app.wide_rank(restaurant_id) >= 3) with check (app.wide_rank(restaurant_id) >= 3)', t);
    execute format('create policy remove on public.%I for delete to authenticated using (app.wide_rank(restaurant_id) >= 3)', t);
  end loop;
end $$;

create policy read on public.branch_item_overrides for select to authenticated using (app.branch_rank(branch_id) >= 1);

create policy read on public.tables for select to authenticated using (app.branch_rank(branch_id) >= 2);
create policy add on public.tables for insert to authenticated with check (app.branch_rank(branch_id) >= 3);
create policy write on public.tables for update to authenticated
  using (app.branch_rank(branch_id) >= 3) with check (app.branch_rank(branch_id) >= 3);

-- الطلبات قراءة فقط للكاشير فأعلى. المطبخ يقرأ عبر get_kitchen_orders دون هاتف الزبون أو المبالغ.
create policy read on public.orders       for select to authenticated using (app.branch_rank(branch_id) >= 2);
create policy read on public.order_items  for select to authenticated using (app.can_see_order(order_id));
create policy read on public.order_events for select to authenticated using (app.can_see_order(order_id));
create policy read on public.payments     for select to authenticated using (app.can_see_order(order_id));
create policy read on public.audit_logs   for select to authenticated using (app.wide_rank(restaurant_id) = 4);

-- ملف شخصي لكل مستخدم جديد
create function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'full_name', ''), 80))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function app.handle_new_user();

create function app.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','restaurants','branches','restaurant_members','menu_categories','menu_items',
                           'modifier_groups','branch_item_overrides','tables','orders'] loop
    execute format('create trigger touch before update on public.%I for each row execute function app.touch()', t);
  end loop;
end $$;

create function app.audit(p_restaurant uuid, p_action text, p_type text, p_id uuid, p_meta jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_logs (restaurant_id, actor_id, action, entity_type, entity_id, metadata)
  values (p_restaurant, auth.uid(), p_action, p_type, p_id, coalesce(p_meta, '{}'))
$$;

-- الضريبة وتعطيل الفرع قرار المالك وحده. والمنطقة الزمنية يجب أن تكون معروفة لقاعدة البيانات.
create function app.guard_branch() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    perform app.fail('INVALID_TIMEZONE');
  end if;
  if tg_op = 'UPDATE' and auth.uid() is not null
     and (new.tax_rate, new.prices_include_tax, new.is_active) is distinct from (old.tax_rate, old.prices_include_tax, old.is_active) then
    if app.wide_rank(new.restaurant_id) < 4 then perform app.fail('FORBIDDEN', 'owner_only'); end if;
    perform app.audit(new.restaurant_id, 'branch.finance_changed', 'branch', new.id, jsonb_build_object(
      'tax_from', old.tax_rate, 'tax_to', new.tax_rate, 'active', new.is_active));
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.branches for each row execute function app.guard_branch();

create function app.audit_price() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.price <> old.price then
    perform app.audit(new.restaurant_id, 'item.price_changed', 'menu_item', new.id,
      jsonb_build_object('name', new.name, 'from', old.price, 'to', new.price));
  end if;
  if new.deleted_at is not null and old.deleted_at is null then
    perform app.audit(new.restaurant_id, 'item.deleted', 'menu_item', new.id, jsonb_build_object('name', new.name));
  end if;
  return new;
end $$;
create trigger audit_price after update on public.menu_items for each row execute function app.audit_price();
