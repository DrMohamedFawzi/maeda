export type Role = "kitchen" | "staff" | "manager" | "owner";
export type OrderStatus = "pending" | "accepted" | "preparing" | "ready" | "completed" | "cancelled";
export type OrderType = "dine_in" | "pickup";
export type PaymentStatus = "unpaid" | "paid" | "refunded";
export type PaymentMethod = "cash" | "card_terminal";
export type CancelReason = "out_of_stock" | "customer_request" | "duplicate" | "other";

export const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type Day = (typeof DAYS)[number];
export type Period = { open: string; close: string };
export type OpeningHours = Partial<Record<Day, Period[]>>;

export type ModifierSnapshot = { group: string; name: string; price: number };

export type MenuOption = { id: string; name: string; price: number };
export type MenuGroup = { id: string; name: string; min: number; max: number; options: MenuOption[] };
export type MenuItem = {
  id: string; name: string; description: string; price: number; image_path: string | null;
  calories: number | null; tags: string[]; groups: MenuGroup[];
};
export type MenuCategory = {
  id: string; name: string; available_from: string | null; available_to: string | null; items: MenuItem[];
};
export type PublicBranch = {
  id: string; name: string; address: string; phone: string; timezone: string; opening_hours: OpeningHours;
  tax_rate: number; prices_include_tax: boolean; allow_dine_in: boolean; allow_pickup: boolean; prep_minutes: number;
  prices: Record<string, number>;
};
export type PublicMenu = {
  id: string; name: string; slug: string; description: string; city: string; logo_path: string | null;
  currency: string; is_indexable: boolean; branches: PublicBranch[]; categories: MenuCategory[];
};
export type Availability = { accepting: boolean; open: boolean; unavailable: string[] };

export type Tracking = {
  number: number; type: OrderType; status: OrderStatus; payment_status: PaymentStatus; table_label: string | null;
  pickup_at: string | null; created_at: string; expected_at: string | null; subtotal: number; tax: number; total: number;
  tax_included: boolean; currency: string; cancel_reason: CancelReason | null; restaurant: string; slug: string;
  branch: string; address: string; branch_phone: string; timezone: string;
  items: { name: string; quantity: number; line_total: number; note: string; modifiers: ModifierSnapshot[] }[];
};

export type Order = {
  id: string; number: number; type: OrderType; status: OrderStatus; payment_status: PaymentStatus;
  payment_method: PaymentMethod | null; table_label: string | null; customer_name: string | null;
  customer_phone: string | null; pickup_at: string | null; subtotal: number; tax: number; total: number; note: string;
  cancel_reason: CancelReason | null; cancel_note: string | null; created_at: string; accepted_at: string | null;
  ready_at: string | null; created_by: string | null;
  order_items: { id: string; name_snapshot: string; quantity: number; unit_price: number; line_total: number; note: string; modifiers_snapshot: ModifierSnapshot[]; position: number }[];
};

export type KitchenOrder = {
  id: string; number: number; type: OrderType; status: "accepted" | "preparing" | "ready"; table_label: string | null;
  pickup_at: string | null; accepted_at: string; note: string;
  items: { name: string; quantity: number; note: string; modifiers: ModifierSnapshot[] }[];
};

export type Branch = {
  id: string; restaurant_id: string; name: string; address: string; phone: string; timezone: string; opening_hours: OpeningHours;
  tax_rate: number; prices_include_tax: boolean; accepting_orders: boolean; allow_dine_in: boolean; allow_pickup: boolean;
  auto_accept: boolean; prep_minutes: number; is_active: boolean;
};
export type Restaurant = {
  id: string; name: string; slug: string; description: string; city: string; logo_path: string | null; currency: string;
  is_published: boolean; is_indexable: boolean;
};
export type Membership = { role: Role; branch_id: string | null; restaurant: Restaurant; branches: Branch[] };

export type Report = {
  sales: number; orders: number; cancelled: number; average: number; prep_minutes: number | null;
  by_day: { day: string; sales: number; orders: number }[]; by_hour: { hour: number; orders: number }[];
  top_items: { name: string; quantity: number; sales: number }[];
  by_method: Partial<Record<PaymentMethod, number>>; by_type: Partial<Record<OrderType, number>>;
};
