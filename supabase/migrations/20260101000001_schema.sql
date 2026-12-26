-- مائدة: الجداول والأنواع والقيود.
-- المبالغ bigint بأصغر وحدة للعملة. القيود المركبة (restaurant_id, id) تمنع ربط سجل بمطعم آخر
-- حتى لو أخطأت طبقة التطبيق.

-- كل ما يُنشأ لاحقًا مغلق افتراضيًا أمام anon و authenticated إلى أن يُمنح صراحة.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges revoke execute on functions from public;

create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to anon, authenticated, service_role;

create type public.member_role    as enum ('kitchen', 'staff', 'manager', 'owner');
create type public.order_type     as enum ('dine_in', 'pickup');
create type public.order_status   as enum ('pending', 'accepted', 'preparing', 'ready', 'completed', 'cancelled');
create type public.payment_status as enum ('unpaid', 'paid', 'refunded');
create type public.payment_method as enum ('cash', 'card_terminal');
create type public.invite_status  as enum ('pending', 'accepted', 'revoked');

create function app.fail(p_code text, p_detail text default null) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'P0001', message = p_code, detail = coalesce(p_detail, '');
end $$;

-- {"sun":[{"open":"08:00","close":"23:00"}], ...} — إغلاق <= فتح يعني بعد منتصف الليل.
create function app.valid_hours(h jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(h) = 'object'
    and (select count(*) from jsonb_object_keys(h) k
         where k not in ('sun','mon','tue','wed','thu','fri','sat')) = 0
    and not exists (
      select 1 from jsonb_each(h) d
      where case when jsonb_typeof(d.value) <> 'array' then true
        else jsonb_array_length(d.value) > 2 or exists (
          select 1 from jsonb_array_elements(d.value) p
          where coalesce(p->>'open', '')  !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
             or coalesce(p->>'close', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
        end)
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (length(full_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete restrict,
  name text not null check (length(name) between 2 and 60),
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$'),
  description text not null default '' check (length(description) <= 300),
  city text not null default '' check (length(city) <= 60),
  logo_path text check (length(logo_path) <= 200),
  currency text not null default 'ILS' check (currency in ('ILS','JOD','EGP','SAR','AED','KWD','QAR','BHD','OMR','USD')),
  is_published boolean not null default false,
  is_indexable boolean not null default true,
  plan text not null default 'trial' check (plan in ('trial','starter','pro')),
  trial_ends_at timestamptz not null default now() + interval '14 days',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null check (length(name) between 2 and 60),
  address text not null default '' check (length(address) <= 200),
  phone text not null default '' check (phone = '' or phone ~ '^\+?[0-9]{7,15}$'),
  timezone text not null default 'Asia/Hebron',
  opening_hours jsonb not null check (app.valid_hours(opening_hours)),
  tax_rate numeric(5,2) not null default 0 check (tax_rate between 0 and 30),
  prices_include_tax boolean not null default true,
  accepting_orders boolean not null default true,
  allow_dine_in boolean not null default true,
  allow_pickup boolean not null default true,
  auto_accept boolean not null default false,
  prep_minutes int not null default 20 check (prep_minutes between 5 and 120),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id)
);

create table public.restaurant_members (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null,
  branch_id uuid,                       -- null = كل الفروع
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, user_id),
  foreign key (restaurant_id, branch_id) references public.branches (restaurant_id, id) on delete cascade,
  check (role <> 'owner' or (branch_id is null and is_active))
);
create index on public.restaurant_members (user_id);
create unique index one_owner_per_restaurant on public.restaurant_members (restaurant_id) where role = 'owner';

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  branch_id uuid,
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role public.member_role not null check (role <> 'owner'),
  token_hash bytea not null unique,     -- لا نخزن الرمز نفسه أبدًا
  status public.invite_status not null default 'pending',
  invited_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now(),
  foreign key (restaurant_id, branch_id) references public.branches (restaurant_id, id) on delete cascade
);
create unique index one_pending_invite on public.invitations (restaurant_id, email) where status = 'pending';

create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null check (length(name) between 2 and 40),
  position int not null default 0,
  available_from time,
  available_to time,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id),
  check ((available_from is null) = (available_to is null))
);
create index on public.menu_categories (restaurant_id, position);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  category_id uuid not null,
  name text not null check (length(name) between 2 and 80),
  description text not null default '' check (length(description) <= 300),
  price bigint not null check (price between 0 and 100000000),
  image_path text check (length(image_path) <= 200),
  calories int check (calories between 0 and 5000),
  tags text[] not null default '{}' check (tags <@ array['spicy','vegetarian','new','popular']),
  is_active boolean not null default true,
  position int not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id),
  foreign key (restaurant_id, category_id) references public.menu_categories (restaurant_id, id)
);
create index on public.menu_items (category_id, position);

create table public.modifier_groups (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null check (length(name) between 2 and 40),
  min_select int not null default 0 check (min_select >= 0),
  max_select int not null default 1 check (max_select between 1 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id),
  check (min_select <= max_select)
);
create index on public.modifier_groups (restaurant_id);

create table public.modifier_options (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  group_id uuid not null,
  name text not null check (length(name) between 1 and 40),
  price_delta bigint not null default 0 check (price_delta between 0 and 100000000),
  is_available boolean not null default true,
  position int not null default 0,
  foreign key (restaurant_id, group_id) references public.modifier_groups (restaurant_id, id) on delete cascade
);
create index on public.modifier_options (group_id, position);

create table public.item_modifier_groups (
  restaurant_id uuid not null,
  item_id uuid not null,
  group_id uuid not null,
  position int not null default 0,
  primary key (item_id, group_id),
  foreign key (restaurant_id, item_id)  references public.menu_items (restaurant_id, id) on delete cascade,
  foreign key (restaurant_id, group_id) references public.modifier_groups (restaurant_id, id) on delete cascade
);
create index on public.item_modifier_groups (group_id);

create table public.branch_item_overrides (
  restaurant_id uuid not null,
  branch_id uuid not null,
  item_id uuid not null,
  price_override bigint check (price_override between 0 and 100000000),
  is_available boolean not null default true,
  unavailable_until timestamptz,        -- تنتهي وحدها دون مهمة دورية
  updated_at timestamptz not null default now(),
  primary key (branch_id, item_id),
  foreign key (restaurant_id, branch_id) references public.branches (restaurant_id, id) on delete cascade,
  foreign key (restaurant_id, item_id)   references public.menu_items (restaurant_id, id) on delete cascade
);

create table public.tables (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete cascade,
  label text not null check (length(label) between 1 and 20),
  code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  seats int check (seats between 1 and 30),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, label),
  unique (branch_id, id)
);

create table public.order_counters (
  branch_id uuid not null references public.branches (id) on delete cascade,
  business_date date not null,
  last_number int not null,
  primary key (branch_id, business_date)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  branch_id uuid not null,
  table_id uuid,
  table_label text,
  business_date date not null,
  number int not null,
  type public.order_type not null,
  status public.order_status not null default 'pending',
  payment_status public.payment_status not null default 'unpaid',
  payment_method public.payment_method,
  customer_name text check (length(customer_name) <= 60),
  customer_phone text check (length(customer_phone) <= 16),
  pickup_at timestamptz,
  subtotal bigint not null check (subtotal >= 0),
  tax bigint not null check (tax >= 0),
  total bigint not null check (total >= 0),
  note text not null default '' check (length(note) <= 300),
  public_token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  idempotency_key uuid not null,
  created_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  preparing_at timestamptz,
  ready_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text check (cancel_reason in ('out_of_stock','customer_request','duplicate','other')),
  cancel_note text check (length(cancel_note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, business_date, number),
  unique (branch_id, idempotency_key),
  -- لا تُحذف الطلبات: restrict يمنع حذف فرع أو مطعم له طلبات
  foreign key (restaurant_id, branch_id) references public.branches (restaurant_id, id) on delete restrict,
  foreign key (branch_id, table_id) references public.tables (branch_id, id) on delete restrict
);
create index on public.orders (branch_id, status, created_at);
create index on public.orders (branch_id, created_at desc);
create index on public.orders (restaurant_id, business_date);
create index on public.orders (table_id) where status = 'pending';

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  item_id uuid references public.menu_items (id) on delete set null,
  name_snapshot text not null,
  unit_price bigint not null check (unit_price >= 0),
  quantity int not null check (quantity between 1 and 20),
  modifiers_snapshot jsonb not null default '[]',
  line_total bigint not null check (line_total >= 0),
  note text not null default '' check (length(note) <= 200),
  position int not null
);
create index on public.order_items (order_id);
create index on public.order_items (item_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete restrict,
  from_status public.order_status,
  to_status public.order_status not null,
  actor_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.order_events (order_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  method public.payment_method not null,
  amount bigint not null check (amount >= 0),
  refunded_amount bigint not null default 0 check (refunded_amount between 0 and amount),
  recorded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
-- دفعة واحدة لكل طلب: يمنع تسجيل الدفع مرتين من جهازين
create unique index one_payment_per_order on public.payments (order_id);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.audit_logs (restaurant_id, created_at desc);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (key, window_start)
);
