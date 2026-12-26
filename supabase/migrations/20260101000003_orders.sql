-- مائدة: كل ما يخص الطلب يمر من هنا. لا يوجد insert/update مباشر على orders لأي مستخدم.

-- تاريخ يوم العمل إن كان الفرع مفتوحًا في اللحظة p_at، وإلا null.
-- وردية 18:00–02:00 يوم الخميس تبقى «الخميس» حتى الثانية فجرًا.
create function app.open_business_date(p_hours jsonb, p_tz text, p_at timestamptz) returns date
language plpgsql stable set search_path = '' as $$
declare
  v_local timestamp := p_at at time zone p_tz;
  v_day date; v_p jsonb; v_from timestamp; v_to timestamp;
begin
  for i in 0..1 loop
    v_day := v_local::date - i;
    for v_p in select * from jsonb_array_elements(coalesce(
      p_hours -> (array['sun','mon','tue','wed','thu','fri','sat'])[extract(dow from v_day)::int + 1], '[]')) loop
      v_from := v_day + (v_p->>'open')::time;
      v_to   := v_day + (v_p->>'close')::time;
      if v_to <= v_from then v_to := v_to + interval '1 day'; end if;
      if v_local >= v_from and v_local < v_to then return v_day; end if;
    end loop;
  end loop;
  return null;
end $$;

create function app.category_open(p_from time, p_to time, p_tz text, p_at timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select case when p_from is null then true
    when p_from < p_to then (p_at at time zone p_tz)::time >= p_from and (p_at at time zone p_tz)::time < p_to
    else (p_at at time zone p_tz)::time >= p_from or (p_at at time zone p_tz)::time < p_to end
$$;

create function app.item_available(p_available boolean, p_until timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(p_available, true) or (p_until is not null and p_until <= now())
$$;

create function app.next_order_number(p_branch uuid, p_date date) returns int
language sql set search_path = '' as $$
  insert into public.order_counters as c (branch_id, business_date, last_number) values (p_branch, p_date, 1)
  on conflict (branch_id, business_date) do update set last_number = c.last_number + 1
  returning last_number
$$;

-- النواة المشتركة بين طلب الزبون والطلب اليدوي. الأسعار تُقرأ من القاعدة فقط.
create function app.place_order(
  p_branch uuid, p_type public.order_type, p_table_code text, p_table_id uuid, p_name text, p_phone text,
  p_pickup_at timestamptz, p_items jsonb, p_note text, p_key uuid, p_actor uuid
) returns public.orders
language plpgsql set search_path = '' as $$
declare
  b public.branches; t public.tables; o public.orders; v_item record; v_line jsonb; v_group record;
  v_date date; v_lines jsonb := '[]'; v_mods jsonb; v_ids uuid[]; v_matched int; v_qty int; v_unit bigint;
  v_subtotal bigint := 0; v_tax bigint; v_status public.order_status; v_pos int := 0;
begin
  -- نفس المفتاح = نفس الطلب، حتى لو أعاد الجوال الإرسال بسبب ضعف الشبكة
  perform pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  select * into o from public.orders where branch_id = p_branch and idempotency_key = p_key;
  if found then return o; end if;

  select br.* into b from public.branches br
    join public.restaurants r on r.id = br.restaurant_id
    where br.id = p_branch and br.is_active and r.deleted_at is null and (r.is_published or p_actor is not null);
  if not found then perform app.fail('BRANCH_NOT_FOUND'); end if;

  v_date := app.open_business_date(b.opening_hours, b.timezone, now());
  if p_actor is null and (v_date is null or not b.accepting_orders) then
    perform app.fail('ORDER_BRANCH_CLOSED');
  end if;
  v_date := coalesce(v_date, (now() at time zone b.timezone)::date);

  if p_type = 'dine_in' then
    if not b.allow_dine_in then perform app.fail('ORDER_TYPE_UNAVAILABLE'); end if;
    select * into t from public.tables
      where branch_id = b.id and is_active
        and ((p_table_code is not null and code = p_table_code) or (p_actor is not null and id = p_table_id));
    if not found then perform app.fail('TABLE_INVALID'); end if;
    if p_actor is null and (select count(*) from public.orders where table_id = t.id and status = 'pending') >= 5 then
      perform app.fail('TOO_MANY_PENDING');
    end if;
  else
    if not b.allow_pickup then perform app.fail('ORDER_TYPE_UNAVAILABLE'); end if;
    if p_actor is null and (coalesce(length(trim(p_name)), 0) < 2 or coalesce(p_phone, '') !~ '^\+?[0-9]{7,15}$') then
      perform app.fail('CUSTOMER_REQUIRED');
    end if;
    if p_pickup_at is not null and (p_pickup_at < now() + interval '10 minutes' or p_pickup_at > now() + interval '24 hours'
       or app.open_business_date(b.opening_hours, b.timezone, p_pickup_at) is null) then
      perform app.fail('PICKUP_TIME_INVALID');
    end if;
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    perform app.fail('CART_INVALID');
  end if;

  for v_line in select * from jsonb_array_elements(p_items) loop
    v_pos := v_pos + 1;
    v_qty := (v_line->>'quantity')::int;
    if v_qty is null or v_qty not between 1 and 20 then perform app.fail('CART_INVALID'); end if;

    select i.id, i.name, coalesce(ov.price_override, i.price) as price,
           i.is_active and app.item_available(ov.is_available, ov.unavailable_until)
             and app.category_open(c.available_from, c.available_to, b.timezone, now()) as ok
      into v_item
      from public.menu_items i
      join public.menu_categories c on c.id = i.category_id and c.deleted_at is null
      left join public.branch_item_overrides ov on ov.item_id = i.id and ov.branch_id = b.id
      where i.id = (v_line->>'item_id')::uuid and i.restaurant_id = b.restaurant_id and i.deleted_at is null;
    if not found then perform app.fail('ITEM_UNAVAILABLE', v_line->>'item_id'); end if;
    if not v_item.ok then perform app.fail('ITEM_UNAVAILABLE', v_item.id::text); end if;

    select coalesce(array_agg(x::uuid), '{}') into v_ids
      from jsonb_array_elements_text(coalesce(v_line->'option_ids', '[]')) x;
    if cardinality(v_ids) <> (select count(distinct x) from unnest(v_ids) x) then perform app.fail('OPTIONS_INVALID', v_item.id::text); end if;

    -- الخيارات المقبولة: متاحة ومن مجموعة مربوطة بهذا الصنف تحديدًا
    select count(*), coalesce(jsonb_agg(jsonb_build_object('group', g.name, 'name', op.name, 'price', op.price_delta)
             order by ig.position, op.position), '[]'), v_item.price + coalesce(sum(op.price_delta), 0)
      into v_matched, v_mods, v_unit
      from public.item_modifier_groups ig
      join public.modifier_groups g on g.id = ig.group_id
      join public.modifier_options op on op.group_id = g.id and op.is_available
      where ig.item_id = v_item.id and op.id = any (v_ids);
    if v_matched <> cardinality(v_ids) then perform app.fail('OPTIONS_INVALID', v_item.id::text); end if;

    for v_group in
      select g.min_select, g.max_select,
             (select count(*) from public.modifier_options op where op.group_id = g.id and op.id = any (v_ids)) as n
      from public.item_modifier_groups ig join public.modifier_groups g on g.id = ig.group_id
      where ig.item_id = v_item.id
    loop
      if v_group.n < v_group.min_select or v_group.n > v_group.max_select then
        perform app.fail('OPTIONS_INVALID', v_item.id::text);
      end if;
    end loop;

    v_subtotal := v_subtotal + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_object('item_id', v_item.id, 'name', v_item.name, 'unit', v_unit, 'qty', v_qty,
      'mods', v_mods, 'note', left(coalesce(v_line->>'note', ''), 200), 'pos', v_pos);
  end loop;

  v_tax := case when b.prices_include_tax then round(v_subtotal * b.tax_rate / (100 + b.tax_rate))
                else round(v_subtotal * b.tax_rate / 100) end;
  v_status := case when p_actor is not null or b.auto_accept then 'accepted' else 'pending' end;

  insert into public.orders (restaurant_id, branch_id, table_id, table_label, business_date, number, type, status,
    customer_name, customer_phone, pickup_at, subtotal, tax, total, note, idempotency_key, created_by, accepted_at)
  values (b.restaurant_id, b.id, t.id, t.label, v_date, app.next_order_number(b.id, v_date), p_type, v_status,
    nullif(left(trim(p_name), 60), ''), nullif(p_phone, ''), case when p_type = 'pickup' then p_pickup_at end,
    v_subtotal, v_tax, v_subtotal + case when b.prices_include_tax then 0 else v_tax end,
    left(coalesce(p_note, ''), 300), p_key, p_actor, case when v_status = 'accepted' then now() end)
  returning * into o;

  insert into public.order_items (order_id, item_id, name_snapshot, unit_price, quantity, modifiers_snapshot, line_total, note, position)
  select o.id, (l->>'item_id')::uuid, l->>'name', (l->>'unit')::bigint, (l->>'qty')::int, l->'mods',
         (l->>'unit')::bigint * (l->>'qty')::int, l->>'note', (l->>'pos')::int
  from jsonb_array_elements(v_lines) l;

  insert into public.order_events (order_id, from_status, to_status, actor_id) values (o.id, null, v_status, p_actor);
  return o;
end $$;

-- طلب الزبون: لـ service_role فقط، أي أن الطريق الوحيد إليه هو خادم التطبيق بعد حد المعدل.
create function public.create_public_order(
  p_branch uuid, p_type public.order_type, p_table_code text, p_name text, p_phone text,
  p_pickup_at timestamptz, p_items jsonb, p_note text, p_key uuid
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  o := app.place_order(p_branch, p_type, p_table_code, null, p_name, p_phone, p_pickup_at, p_items, p_note, p_key, null);
  return jsonb_build_object('number', o.number, 'token', o.public_token);
end $$;

create function public.create_manual_order(
  p_branch uuid, p_type public.order_type, p_table uuid, p_name text, p_phone text, p_items jsonb, p_note text, p_key uuid
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if app.branch_rank(p_branch) < 2 then perform app.fail('FORBIDDEN'); end if;
  o := app.place_order(p_branch, p_type, null, p_table, p_name, p_phone, null, p_items, p_note, p_key, auth.uid());
  return jsonb_build_object('id', o.id, 'number', o.number);
end $$;

-- الانتقالات المسموحة في مكان واحد. for update يمنع جهازين من تغيير الطلب معًا.
create function public.transition_order(p_order uuid, p_action text) returns public.order_status
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_rank int; v_from public.order_status; v_to public.order_status; v_need int;
begin
  select * into o from public.orders where id = p_order for update;
  v_rank := app.branch_rank(o.branch_id);
  if o.id is null or v_rank = 0 then perform app.fail('ORDER_NOT_FOUND'); end if;

  case p_action
    when 'accept'   then v_from := 'pending';   v_to := 'accepted';  v_need := 2;
    when 'start'    then v_from := 'accepted';  v_to := 'preparing'; v_need := 1;
    when 'ready'    then v_from := 'preparing'; v_to := 'ready';     v_need := 1;
    when 'complete' then v_from := 'ready';     v_to := 'completed'; v_need := 2;
    else perform app.fail('ACTION_INVALID');
  end case;
  if v_rank < v_need then perform app.fail('FORBIDDEN'); end if;
  if o.status <> v_from then perform app.fail('ORDER_CONFLICT', o.status::text); end if;
  if v_to = 'completed' and o.payment_status <> 'paid' then perform app.fail('PAYMENT_REQUIRED'); end if;

  update public.orders set status = v_to,
    accepted_at  = case when v_to = 'accepted'  then now() else accepted_at end,
    preparing_at = case when v_to = 'preparing' then now() else preparing_at end,
    ready_at     = case when v_to = 'ready'     then now() else ready_at end,
    completed_at = case when v_to = 'completed' then now() else completed_at end
  where id = o.id;
  insert into public.order_events (order_id, from_status, to_status, actor_id) values (o.id, v_from, v_to, auth.uid());
  return v_to;
end $$;

-- قبل التحضير: الكاشير. بعده أو بعد الدفع: المدير، مع تدقيق.
create function public.cancel_order(p_order uuid, p_reason text, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_rank int; v_sensitive boolean;
begin
  select * into o from public.orders where id = p_order for update;
  v_rank := app.branch_rank(o.branch_id);
  if o.id is null or v_rank = 0 then perform app.fail('ORDER_NOT_FOUND'); end if;
  if v_rank < 2 then perform app.fail('FORBIDDEN'); end if;
  if p_reason is null or p_reason not in ('out_of_stock','customer_request','duplicate','other') then perform app.fail('REASON_REQUIRED'); end if;
  if o.status in ('completed', 'cancelled') then perform app.fail('ORDER_CONFLICT', o.status::text); end if;
  v_sensitive := o.status in ('preparing', 'ready') or o.payment_status = 'paid';
  if v_sensitive and v_rank < 3 then perform app.fail('FORBIDDEN', 'manager_required'); end if;

  update public.orders set status = 'cancelled', cancelled_at = now(), cancel_reason = p_reason,
    cancel_note = left(coalesce(p_note, ''), 200),
    payment_status = case when payment_status = 'paid' then 'refunded'::public.payment_status else payment_status end
  where id = o.id;
  update public.payments set refunded_amount = amount where order_id = o.id;
  insert into public.order_events (order_id, from_status, to_status, actor_id) values (o.id, o.status, 'cancelled', auth.uid());
  if v_sensitive then
    perform app.audit(o.restaurant_id, 'order.cancelled', 'order', o.id, jsonb_build_object('number', o.number,
      'from_status', o.status, 'reason', p_reason, 'refunded', case when o.payment_status = 'paid' then o.total else 0 end));
  end if;
end $$;

create function public.record_payment(p_order uuid, p_method public.payment_method) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null or app.branch_rank(o.branch_id) = 0 then perform app.fail('ORDER_NOT_FOUND'); end if;
  if app.branch_rank(o.branch_id) < 2 then perform app.fail('FORBIDDEN'); end if;
  if o.payment_status <> 'unpaid' or o.status = 'cancelled' then perform app.fail('ORDER_CONFLICT', o.payment_status::text); end if;
  insert into public.payments (order_id, method, amount, recorded_by) values (o.id, p_method, o.total, auth.uid());
  update public.orders set payment_status = 'paid', payment_method = p_method where id = o.id;
end $$;

-- شاشة المطبخ: أقل بيانات تكفي للطبخ
create function public.get_kitchen_orders(p_branch uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if app.branch_rank(p_branch) < 1 then perform app.fail('FORBIDDEN'); end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', o.id, 'number', o.number, 'type', o.type, 'status', o.status, 'table_label', o.table_label,
      'pickup_at', o.pickup_at, 'accepted_at', o.accepted_at, 'note', o.note,
      'items', (select jsonb_agg(jsonb_build_object('name', i.name_snapshot, 'quantity', i.quantity, 'note', i.note,
                 'modifiers', i.modifiers_snapshot) order by i.position) from public.order_items i where i.order_id = o.id)
    ) order by o.accepted_at), '[]')
    from public.orders o where o.branch_id = p_branch
      and (o.status in ('accepted', 'preparing') or (o.status = 'ready' and o.ready_at > now() - interval '30 minutes')));
end $$;

-- صفحة التتبع: الرمز هو المفتاح، والهاتف والاسم لا يخرجان
create function public.get_order_tracking(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'number', o.number, 'type', o.type, 'status', o.status, 'payment_status', o.payment_status,
    'table_label', o.table_label, 'pickup_at', o.pickup_at, 'created_at', o.created_at,
    'expected_at', coalesce(o.pickup_at, o.accepted_at + make_interval(mins => b.prep_minutes)),
    'subtotal', o.subtotal, 'tax', o.tax, 'total', o.total, 'tax_included', b.prices_include_tax, 'currency', r.currency,
    'cancel_reason', o.cancel_reason, 'restaurant', r.name, 'slug', r.slug, 'branch', b.name, 'address', b.address,
    'branch_phone', b.phone, 'timezone', b.timezone,
    'items', (select jsonb_agg(jsonb_build_object('name', i.name_snapshot, 'quantity', i.quantity, 'line_total', i.line_total,
               'note', i.note, 'modifiers', i.modifiers_snapshot) order by i.position) from public.order_items i where i.order_id = o.id))
  from public.orders o join public.branches b on b.id = o.branch_id join public.restaurants r on r.id = o.restaurant_id
  where length(p_token) = 64 and o.public_token = p_token
$$;

-- تنبيه فوري بلا بيانات: الشاشة تستقبل «تغيّر شيء» ثم تجلب عبر الصلاحيات المعتادة.
create function app.broadcast_order() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform realtime.send(jsonb_build_object('id', new.id), 'order', 'branch:' || new.branch_id, true);
    if tg_op = 'UPDATE' then
      perform realtime.send('{}'::jsonb, 'status', 'order:' || new.public_token, false);
    end if;
  exception when others then
    raise warning 'realtime.send failed: %', sqlerrm;   -- عطل البث لا يُسقط الطلب
  end;
  return null;
end $$;
create trigger broadcast after insert or update on public.orders
  for each row execute function app.broadcast_order();

create function public.hit_rate_limit(p_key text, p_max int, p_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_seconds) * p_seconds); v_hits int;
begin
  insert into public.rate_limits as r (key, window_start) values (p_key, v_window)
  on conflict (key, window_start) do update set hits = r.hits + 1 returning hits into v_hits;
  return v_hits <= p_max;
end $$;

-- مهمة يومية: إخفاء بيانات الزبائن بعد 12 شهرًا وتنظيف عدادات المعدل
create function public.run_maintenance() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_orders int;
begin
  update public.orders set customer_name = null, customer_phone = null
    where created_at < now() - interval '12 months' and (customer_name is not null or customer_phone is not null);
  get diagnostics v_orders = row_count;
  delete from public.rate_limits where window_start < now() - interval '1 day';
  return jsonb_build_object('anonymized', v_orders);
end $$;
