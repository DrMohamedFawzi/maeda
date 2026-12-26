-- مائدة: القائمة العامة، الإعداد، الموظفون، التقارير.

create function public.get_public_menu(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', r.id, 'name', r.name, 'slug', r.slug, 'description', r.description, 'city', r.city,
    'logo_path', r.logo_path, 'currency', r.currency, 'is_indexable', r.is_indexable,
    'branches', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'address', b.address, 'phone', b.phone,
        'timezone', b.timezone, 'opening_hours', b.opening_hours, 'tax_rate', b.tax_rate, 'prices_include_tax', b.prices_include_tax,
        'allow_dine_in', b.allow_dine_in, 'allow_pickup', b.allow_pickup, 'prep_minutes', b.prep_minutes,
        'prices', (select coalesce(jsonb_object_agg(ov.item_id, ov.price_override), '{}') from public.branch_item_overrides ov
                   where ov.branch_id = b.id and ov.price_override is not null)) order by b.created_at), '[]')
      from public.branches b where b.restaurant_id = r.id and b.is_active),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name,
        'available_from', to_char(c.available_from, 'HH24:MI'), 'available_to', to_char(c.available_to, 'HH24:MI'),
        'items', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'description', i.description, 'price', i.price,
            'image_path', i.image_path, 'calories', i.calories, 'tags', to_jsonb(i.tags),
            'groups', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'min', g.min_select, 'max', g.max_select,
                'options', (select coalesce(jsonb_agg(jsonb_build_object('id', op.id, 'name', op.name, 'price', op.price_delta) order by op.position), '[]')
                            from public.modifier_options op where op.group_id = g.id and op.is_available)) order by ig.position), '[]')
              from public.item_modifier_groups ig join public.modifier_groups g on g.id = ig.group_id where ig.item_id = i.id)
          ) order by i.position, i.created_at), '[]')
          from public.menu_items i where i.category_id = c.id and i.is_active and i.deleted_at is null)
      ) order by c.position, c.created_at), '[]')
      from public.menu_categories c where c.restaurant_id = r.id and c.deleted_at is null))
  from public.restaurants r where r.slug = p_slug and r.is_published and r.deleted_at is null
$$;

-- الحالة المتغيرة وحدها: لا تُخزّن مؤقتًا، وتبقى صغيرة
create function public.get_public_availability(p_branch uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'accepting', b.accepting_orders,
    'open', app.open_business_date(b.opening_hours, b.timezone, now()) is not null,
    'unavailable', (select coalesce(jsonb_agg(ov.item_id), '[]') from public.branch_item_overrides ov
      where ov.branch_id = b.id and not app.item_available(ov.is_available, ov.unavailable_until)))
  from public.branches b join public.restaurants r on r.id = b.restaurant_id
  where b.id = p_branch and b.is_active and r.is_published and r.deleted_at is null
$$;

create function public.list_indexable_restaurants() returns table (slug text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.slug, r.updated_at from public.restaurants r
  where r.is_published and r.is_indexable and r.deleted_at is null order by r.created_at limit 5000
$$;

create function public.resolve_table(p_slug text, p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('branch_id', t.branch_id, 'label', t.label, 'code', t.code)
  from public.tables t join public.branches b on b.id = t.branch_id and b.is_active
  join public.restaurants r on r.id = b.restaurant_id and r.is_published and r.deleted_at is null
  where r.slug = p_slug and t.code = p_code and t.is_active
$$;

create function app.seed_template(p_restaurant uuid, p_template text, p_unit bigint) returns void
language plpgsql set search_path = '' as $$
declare v_menu jsonb; v_cat jsonb; v_item jsonb; v_cat_id uuid; v_item_id uuid; v_size uuid; c int := 0; i int;
begin
  v_menu := case p_template
    when 'cafe' then '[
      {"name":"قهوة ساخنة","items":[["إسبريسو","جرعة مزدوجة من حبوب محمصة وسط",8,false],["كابتشينو","إسبريسو وحليب مبخّر ورغوة كثيفة",12,true],["لاتيه","إسبريسو وحليب مبخّر",13,true],["قهوة عربية","دلّة صغيرة بالهيل",10,false]]},
      {"name":"مشروبات باردة","items":[["آيس لاتيه","إسبريسو وحليب بارد وثلج",14,true],["ليمون ونعنع","عصير ليمون طازج ونعنع",10,false]]},
      {"name":"حلويات","items":[["كعكة تمر","تقدّم دافئة مع صوص الكراميل",15,false],["كوكيز شوكولاتة","قطعتان مخبوزتان اليوم",9,false]]}]'::jsonb
    when 'fast_food' then '[
      {"name":"برجر","items":[["برجر لحم كلاسيك","150 غم لحم طازج، جبنة شيدر، خس وبندورة",28,true],["برجر دجاج مقرمش","صدر دجاج متبّل ومقلي، صوص ثوم",25,true]]},
      {"name":"سندويشات","items":[["شاورما دجاج","خبز صاج، ثوم، مخلل",16,true],["فلافل","خمس حبات، طحينة، سلطة",8,false]]},
      {"name":"جانبية ومشروبات","items":[["بطاطا مقلية","مقطعة ومقلية عند الطلب",10,true],["كولا","علبة 330 مل",5,false],["ماء","500 مل",3,false]]}]'::jsonb
    else '[]'::jsonb end;
  if jsonb_array_length(v_menu) = 0 then return; end if;

  insert into public.modifier_groups (restaurant_id, name, min_select, max_select)
    values (p_restaurant, 'الحجم', 1, 1) returning id into v_size;
  insert into public.modifier_options (restaurant_id, group_id, name, price_delta, position)
    values (p_restaurant, v_size, 'عادي', 0, 0), (p_restaurant, v_size, 'كبير', 5 * p_unit, 1);

  for v_cat in select * from jsonb_array_elements(v_menu) loop
    insert into public.menu_categories (restaurant_id, name, position) values (p_restaurant, v_cat->>'name', c) returning id into v_cat_id;
    c := c + 1; i := 0;
    for v_item in select * from jsonb_array_elements(v_cat->'items') loop
      insert into public.menu_items (restaurant_id, category_id, name, description, price, position)
        values (p_restaurant, v_cat_id, v_item->>0, v_item->>1, (v_item->>2)::bigint * p_unit, i) returning id into v_item_id;
      i := i + 1;
      if (v_item->>3)::boolean then
        insert into public.item_modifier_groups (restaurant_id, item_id, group_id) values (p_restaurant, v_item_id, v_size);
      end if;
    end loop;
  end loop;
end $$;

create function public.create_restaurant(
  p_name text, p_slug text, p_currency text, p_city text, p_branch_name text, p_address text, p_phone text,
  p_timezone text, p_hours jsonb, p_tax_rate numeric, p_include_tax boolean, p_template text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_rid uuid; v_bid uuid;
begin
  if v_uid is null then perform app.fail('UNAUTHENTICATED'); end if;
  if (select count(*) from public.restaurants where owner_id = v_uid and deleted_at is null) >= 5 then
    perform app.fail('RESTAURANT_LIMIT');
  end if;
  begin
    insert into public.restaurants (owner_id, name, slug, currency, city)
      values (v_uid, trim(p_name), p_slug, p_currency, coalesce(p_city, '')) returning id into v_rid;
  exception when unique_violation then perform app.fail('SLUG_TAKEN');
  end;
  insert into public.branches (restaurant_id, name, address, phone, timezone, opening_hours, tax_rate, prices_include_tax)
    values (v_rid, trim(p_branch_name), coalesce(p_address, ''), coalesce(p_phone, ''), p_timezone, p_hours, p_tax_rate, p_include_tax)
    returning id into v_bid;
  insert into public.restaurant_members (restaurant_id, user_id, role) values (v_rid, v_uid, 'owner');
  perform app.seed_template(v_rid, p_template,
    case when p_currency in ('JOD','KWD','BHD','OMR') then 1000 else 100 end::bigint);
  return jsonb_build_object('restaurant_id', v_rid, 'branch_id', v_bid);
end $$;

create function public.delete_restaurant(p_restaurant uuid, p_confirm_slug text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if app.wide_rank(p_restaurant) < 4 then perform app.fail('FORBIDDEN'); end if;
  if not exists (select 1 from public.restaurants where id = p_restaurant and slug = p_confirm_slug) then perform app.fail('CONFIRM_MISMATCH'); end if;
  perform app.audit(p_restaurant, 'restaurant.deleted', 'restaurant', p_restaurant);
  update public.restaurants set deleted_at = now(), is_published = false where id = p_restaurant;
end $$;

create function public.set_accepting_orders(p_branch uuid, p_accepting boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if app.branch_rank(p_branch) < 2 then perform app.fail('FORBIDDEN'); end if;
  update public.branches set accepting_orders = p_accepting where id = p_branch;
end $$;

create function public.set_item_availability(p_branch uuid, p_item uuid, p_available boolean, p_until timestamptz default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if app.branch_rank(p_branch) < 1 then perform app.fail('FORBIDDEN'); end if;
  insert into public.branch_item_overrides (restaurant_id, branch_id, item_id, is_available, unavailable_until)
    select b.restaurant_id, b.id, i.id, p_available, case when p_available then null else p_until end
    from public.branches b join public.menu_items i on i.restaurant_id = b.restaurant_id and i.deleted_at is null
    where b.id = p_branch and i.id = p_item
  on conflict (branch_id, item_id) do update set is_available = excluded.is_available, unavailable_until = excluded.unavailable_until;
  if not found then perform app.fail('ITEM_NOT_FOUND'); end if;
end $$;

create function public.set_branch_price(p_branch uuid, p_item uuid, p_price bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v_rid uuid;
begin
  if app.branch_rank(p_branch) < 3 then perform app.fail('FORBIDDEN'); end if;
  insert into public.branch_item_overrides (restaurant_id, branch_id, item_id, price_override)
    select b.restaurant_id, b.id, i.id, p_price
    from public.branches b join public.menu_items i on i.restaurant_id = b.restaurant_id and i.deleted_at is null
    where b.id = p_branch and i.id = p_item
  on conflict (branch_id, item_id) do update set price_override = excluded.price_override
  returning restaurant_id into v_rid;
  if v_rid is null then perform app.fail('ITEM_NOT_FOUND'); end if;
  perform app.audit(v_rid, 'item.branch_price_changed', 'menu_item', p_item, jsonb_build_object('branch_id', p_branch, 'to', p_price));
end $$;

-- الدالتان التاليتان بصلاحية المستدعي: RLS يقرر، وفائدتهما أن الحفظ يتم كله أو لا يتم.
create function public.save_menu_item(p_id uuid, p_restaurant uuid, p_item jsonb, p_groups uuid[]) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid; v_tags text[];
begin
  select coalesce(array_agg(x), '{}') into v_tags from jsonb_array_elements_text(coalesce(p_item->'tags', '[]')) x;
  if p_id is null then
    insert into public.menu_items (restaurant_id, category_id, name, description, price, image_path, calories, tags, is_active, position)
    values (p_restaurant, (p_item->>'category_id')::uuid, p_item->>'name', coalesce(p_item->>'description', ''), (p_item->>'price')::bigint,
      p_item->>'image_path', (p_item->>'calories')::int, v_tags, (p_item->>'is_active')::boolean,
      (select coalesce(max(position), -1) + 1 from public.menu_items where category_id = (p_item->>'category_id')::uuid))
    returning id into v_id;
  else
    update public.menu_items set category_id = (p_item->>'category_id')::uuid, name = p_item->>'name',
      description = coalesce(p_item->>'description', ''), price = (p_item->>'price')::bigint, image_path = p_item->>'image_path',
      calories = (p_item->>'calories')::int, tags = v_tags, is_active = (p_item->>'is_active')::boolean
    where id = p_id and restaurant_id = p_restaurant and deleted_at is null returning id into v_id;
    if v_id is null then perform app.fail('ITEM_NOT_FOUND'); end if;
  end if;
  delete from public.item_modifier_groups where item_id = v_id;
  insert into public.item_modifier_groups (restaurant_id, item_id, group_id, position)
    select p_restaurant, v_id, g, n from unnest(p_groups) with ordinality u(g, n);
  return v_id;
end $$;

create function public.save_modifier_group(p_id uuid, p_restaurant uuid, p_name text, p_min int, p_max int, p_options jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if jsonb_array_length(p_options) < greatest(1, p_min) then perform app.fail('OPTIONS_TOO_FEW'); end if;
  if p_id is null then
    insert into public.modifier_groups (restaurant_id, name, min_select, max_select) values (p_restaurant, p_name, p_min, p_max) returning id into v_id;
  else
    update public.modifier_groups set name = p_name, min_select = p_min, max_select = p_max
      where id = p_id and restaurant_id = p_restaurant returning id into v_id;
    if v_id is null then perform app.fail('ITEM_NOT_FOUND'); end if;
  end if;
  -- الخيارات الباقية تحتفظ بمعرّفها كي لا تنكسر السلال المفتوحة
  delete from public.modifier_options where group_id = v_id
    and id not in (select (x->>'id')::uuid from jsonb_array_elements(p_options) x where x->>'id' is not null);
  update public.modifier_options o set name = x.v->>'name', price_delta = (x.v->>'price')::bigint,
      is_available = coalesce((x.v->>'available')::boolean, true), position = x.n
    from jsonb_array_elements(p_options) with ordinality x(v, n) where o.group_id = v_id and o.id = (x.v->>'id')::uuid;
  insert into public.modifier_options (restaurant_id, group_id, name, price_delta, is_available, position)
    select p_restaurant, v_id, x.v->>'name', (x.v->>'price')::bigint, coalesce((x.v->>'available')::boolean, true), x.n
    from jsonb_array_elements(p_options) with ordinality x(v, n) where x.v->>'id' is null;
  return v_id;
end $$;

create function public.rotate_table_code(p_table uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_branch uuid;
begin
  select branch_id into v_branch from public.tables where id = p_table;
  if v_branch is null or app.branch_rank(v_branch) < 3 then perform app.fail('FORBIDDEN'); end if;
  update public.tables set code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 12) where id = p_table;
end $$;

-- الموظفون ---------------------------------------------------------------
create function public.create_invitation(p_restaurant uuid, p_email text, p_role public.member_role, p_branch uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); v_email text := lower(trim(p_email)); v_id uuid;
begin
  if not app.can_manage(p_restaurant, p_role, p_branch) then perform app.fail('FORBIDDEN'); end if;
  if exists (select 1 from public.restaurant_members m join auth.users u on u.id = m.user_id
             where m.restaurant_id = p_restaurant and lower(u.email) = v_email) then perform app.fail('ALREADY_MEMBER'); end if;
  -- لا يستبدل مدير فرع دعوة أصدرها من هو أعلى منه
  if exists (select 1 from public.invitations i where i.restaurant_id = p_restaurant and i.email = v_email and i.status = 'pending'
             and not app.can_manage(p_restaurant, i.role, i.branch_id)) then perform app.fail('FORBIDDEN'); end if;
  update public.invitations set status = 'revoked' where restaurant_id = p_restaurant and email = v_email and status = 'pending';
  insert into public.invitations (restaurant_id, branch_id, email, role, token_hash, invited_by)
    values (p_restaurant, p_branch, v_email, p_role, sha256(convert_to(v_token, 'UTF8')), auth.uid()) returning id into v_id;
  perform app.audit(p_restaurant, 'member.invited', 'invitation', v_id, jsonb_build_object('email', v_email, 'role', p_role));
  return v_token;
end $$;

create function public.revoke_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.invitations;
begin
  select * into i from public.invitations where id = p_id and status = 'pending';
  if i.id is null or not app.can_manage(i.restaurant_id, i.role, i.branch_id) then perform app.fail('FORBIDDEN'); end if;
  update public.invitations set status = 'revoked' where id = p_id;
end $$;

create function public.get_invitation(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('restaurant', r.name, 'role', i.role, 'email', i.email, 'branch', b.name)
  from public.invitations i join public.restaurants r on r.id = i.restaurant_id and r.deleted_at is null
  left join public.branches b on b.id = i.branch_id
  where i.token_hash = sha256(convert_to(p_token, 'UTF8')) and i.status = 'pending' and i.expires_at > now()
$$;

-- الرابط وحده لا يكفي: يجب أن يكون المستخدم صاحب البريد المدعو وبريده مؤكد
create function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.invitations;
begin
  select * into i from public.invitations
    where token_hash = sha256(convert_to(p_token, 'UTF8')) and status = 'pending' and expires_at > now() for update;
  if i.id is null then perform app.fail('INVITE_INVALID'); end if;
  if not exists (select 1 from auth.users where id = auth.uid() and lower(email) = i.email and email_confirmed_at is not null) then
    perform app.fail('INVITE_EMAIL_MISMATCH');
  end if;
  insert into public.restaurant_members (restaurant_id, user_id, role, branch_id) values (i.restaurant_id, auth.uid(), i.role, i.branch_id)
    on conflict (restaurant_id, user_id) do nothing;
  if not found then perform app.fail('ALREADY_MEMBER'); end if;
  update public.invitations set status = 'accepted' where id = i.id;
  perform app.audit(i.restaurant_id, 'member.joined', 'member', auth.uid(), jsonb_build_object('role', i.role));
  return i.restaurant_id;
end $$;

-- يجب أن يملك المستدعي صلاحية على حال العضو الحالية والجديدة معًا
create function public.update_member(p_member uuid, p_role public.member_role, p_branch uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.restaurant_members;
begin
  select * into m from public.restaurant_members where id = p_member for update;
  if m.id is null or m.user_id = auth.uid() or not app.can_manage(m.restaurant_id, m.role, m.branch_id)
     or not app.can_manage(m.restaurant_id, p_role, p_branch) then perform app.fail('FORBIDDEN'); end if;
  update public.restaurant_members set role = p_role, branch_id = p_branch, is_active = p_active where id = m.id;
  perform app.audit(m.restaurant_id, 'member.updated', 'member', m.user_id, jsonb_build_object(
    'role_from', m.role, 'role_to', p_role, 'active_from', m.is_active, 'active_to', p_active));
end $$;

create function public.list_members(p_restaurant uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', p.full_name, 'email', u.email, 'role', m.role, 'branch_id', m.branch_id,
      'branch', b.name, 'is_active', m.is_active, 'can_manage', m.user_id <> auth.uid() and app.can_manage(m.restaurant_id, m.role, m.branch_id))
      order by app.role_rank(m.role) desc, p.full_name), '[]')
  from public.restaurant_members m join public.profiles p on p.id = m.user_id join auth.users u on u.id = m.user_id
  left join public.branches b on b.id = m.branch_id
  where m.restaurant_id = p_restaurant
    and (app.wide_rank(p_restaurant) >= 3 or (m.branch_id is not null and app.branch_rank(m.branch_id) >= 3))
$$;

-- التقارير ----------------------------------------------------------------
-- الكاشير: يومه فقط. المدير: فرعه. كل الفروع: من عضويته على المطعم كله.
create function public.get_report(p_restaurant uuid, p_branch uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_rank int; v_today date;
begin
  if p_branch is null then v_rank := app.wide_rank(p_restaurant);
  else
    select app.branch_rank(b.id), coalesce(app.open_business_date(b.opening_hours, b.timezone, now()), (now() at time zone b.timezone)::date)
      into v_rank, v_today from public.branches b where b.id = p_branch and b.restaurant_id = p_restaurant;
  end if;
  if coalesce(v_rank, 0) < 2 or (v_rank = 2 and (p_branch is null or p_from <> v_today or p_to <> v_today)) then perform app.fail('FORBIDDEN'); end if;
  if p_from > p_to or p_to - p_from > 366 then perform app.fail('RANGE_INVALID'); end if;

  return (with o as materialized (
      select ord.*, b.timezone from public.orders ord join public.branches b on b.id = ord.branch_id
      where ord.restaurant_id = p_restaurant and (p_branch is null or ord.branch_id = p_branch) and ord.business_date between p_from and p_to
    ), done as (select * from o where status = 'completed')
    select jsonb_build_object(
      'sales', (select coalesce(sum(total), 0) from done), 'orders', (select count(*) from done),
      'cancelled', (select count(*) from o where status = 'cancelled'),
      'average', (select coalesce(round(avg(total)), 0) from done),
      'prep_minutes', (select round((extract(epoch from avg(ready_at - accepted_at)) / 60)::numeric, 1) from done),
      'by_day', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'sales', coalesce(s.sales, 0), 'orders', coalesce(s.n, 0)) order by d), '[]')
        from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
        left join (select business_date, sum(total) sales, count(*) n from done group by 1) s on s.business_date = d::date),
      'by_hour', (select jsonb_agg(jsonb_build_object('hour', h, 'orders', coalesce(s.n, 0)) order by h) from generate_series(0, 23) h
        left join (select extract(hour from created_at at time zone timezone)::int hr, count(*) n from done group by 1) s on s.hr = h),
      'top_items', (select coalesce(jsonb_agg(x), '[]') from (select i.name_snapshot as name, sum(i.quantity) as quantity, sum(i.line_total) as sales
        from public.order_items i join done on done.id = i.order_id group by 1 order by 2 desc, 3 desc limit 10) x),
      'by_method', (select coalesce(jsonb_object_agg(payment_method, s), '{}') from (select payment_method, sum(total) s from done where payment_method is not null group by 1) x),
      'by_type', (select coalesce(jsonb_object_agg(type, n), '{}') from (select type, count(*) n from done group by 1) x)));
end $$;

-- المنح: القائمة هنا هي كل ما يستطيع كل دور استدعاءه -------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema app from public, anon, authenticated;

grant execute on function app.fail(text, text), app.valid_hours(jsonb), app.role_rank(public.member_role), app.branch_rank(uuid),
  app.restaurant_rank(uuid), app.wide_rank(uuid), app.can_see_profile(uuid), app.can_see_order(uuid) to authenticated, service_role;

grant execute on function public.get_public_menu(text), public.get_public_availability(uuid), public.resolve_table(text, text), public.list_indexable_restaurants(),
  public.get_order_tracking(text), public.get_invitation(text) to anon, authenticated, service_role;

grant execute on function public.create_manual_order(uuid, public.order_type, uuid, text, text, jsonb, text, uuid),
  public.transition_order(uuid, text), public.cancel_order(uuid, text, text), public.record_payment(uuid, public.payment_method),
  public.get_kitchen_orders(uuid), public.create_restaurant(text, text, text, text, text, text, text, text, jsonb, numeric, boolean, text),
  public.delete_restaurant(uuid, text), public.set_accepting_orders(uuid, boolean),
  public.set_item_availability(uuid, uuid, boolean, timestamptz), public.set_branch_price(uuid, uuid, bigint),
  public.save_menu_item(uuid, uuid, jsonb, uuid[]), public.save_modifier_group(uuid, uuid, text, int, int, jsonb),
  public.rotate_table_code(uuid), public.create_invitation(uuid, text, public.member_role, uuid), public.revoke_invitation(uuid),
  public.accept_invitation(text), public.update_member(uuid, public.member_role, uuid, boolean), public.list_members(uuid),
  public.get_report(uuid, uuid, date, date) to authenticated;

grant execute on function public.create_public_order(uuid, public.order_type, text, text, text, timestamptz, jsonb, text, uuid),
  public.hit_rate_limit(text, int, int), public.run_maintenance() to service_role;
