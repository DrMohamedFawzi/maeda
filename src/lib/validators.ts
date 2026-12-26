import { z } from "zod";
import { CURRENCIES, toLatinDigits } from "./money";
import { DAYS } from "./types";

const uuid = z.guid("معرّف غير صالح");
const text = (min: number, max: number, message: string) => z.string().trim().min(min, message).max(max, `الحد الأقصى ${max} حرفًا`);
export const phone = z.string().transform((v) => toLatinDigits(v).replace(/[\s()-]/g, "")).pipe(z.string().regex(/^\+?\d{7,15}$/, "رقم غير صالح"));
const optionalPhone = z.union([z.literal(""), phone]);
export const email = z.string().trim().toLowerCase().pipe(z.email("بريد غير صالح").max(200));
export const password = z.string().min(10, "10 أحرف على الأقل").max(72, "الحد الأقصى 72 حرفًا");
export const token = z.string().regex(/^[0-9a-f]{64}$/);

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "وقت غير صالح");
export const hours = z.partialRecord(z.enum(DAYS), z.array(z.object({ open: time, close: time })).max(2));

const cartLine = z.object({
  item_id: uuid, quantity: z.number().int().min(1).max(20), option_ids: z.array(uuid).max(40), note: z.string().max(200).default(""),
});
const cart = z.array(cartLine).min(1, "السلة فارغة").max(50);

export const publicOrder = z.discriminatedUnion("type", [
  z.object({ type: z.literal("dine_in"), branch: uuid, table: z.string().min(4).max(32), items: cart, note: z.string().max(300).default(""), key: uuid }),
  z.object({
    type: z.literal("pickup"), branch: uuid, name: text(2, 60, "أدخل اسمك"), phone, pickup_at: z.iso.datetime().nullable(),
    items: cart, note: z.string().max(300).default(""), key: uuid,
  }),
]);

const branchFields = {
  address: text(5, 200, "العنوان مطلوب"), phone: optionalPhone, timezone: z.string().min(3).max(60), opening_hours: hours,
  tax_rate: z.coerce.number().min(0, "بين 0 و 30").max(30, "بين 0 و 30"), prices_include_tax: z.boolean(),
};
export const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/, "3 إلى 40 حرفًا إنجليزيًا صغيرًا أو رقمًا أو شرطة");
export const onboarding = z.object({
  name: text(2, 60, "اسم المطعم مطلوب"), slug, currency: z.string().refine((c) => c in CURRENCIES, "عملة غير مدعومة"),
  city: text(2, 60, "المدينة مطلوبة"), branch_name: text(2, 60, "اسم الفرع مطلوب"), ...branchFields,
  template: z.enum(["cafe", "fast_food", "empty"]),
});
export const branch = z.object({
  name: text(2, 60, "اسم الفرع مطلوب"), ...branchFields, allow_dine_in: z.boolean(), allow_pickup: z.boolean(),
  auto_accept: z.boolean(), prep_minutes: z.coerce.number().int().min(5, "بين 5 و 120").max(120, "بين 5 و 120"), is_active: z.boolean(),
});
export const restaurant = z.object({
  name: text(2, 60, "اسم المطعم مطلوب"), slug, city: text(2, 60, "المدينة مطلوبة"), description: z.string().trim().max(300),
  logo_path: z.string().max(200).nullable(), is_indexable: z.boolean(),
});
export const category = z.object({
  name: text(2, 40, "اسم القسم مطلوب"), available_from: time.nullable(), available_to: time.nullable(),
}).refine((c) => (c.available_from === null) === (c.available_to === null), { path: ["available_to"], message: "حدد البداية والنهاية معًا" });
export const item = z.object({
  category_id: uuid, name: text(2, 80, "اسم الصنف مطلوب"), description: z.string().trim().max(300, "الحد الأقصى 300 حرف"),
  price: z.number({ error: "سعر غير صالح" }).int().min(0).max(100_000_000), image_path: z.string().max(200).nullable(),
  calories: z.number().int().min(0).max(5000, "بين 0 و 5000").nullable(),
  tags: z.array(z.enum(["spicy", "vegetarian", "new", "popular"])), is_active: z.boolean(),
});
export const modifierGroup = z.object({
  name: text(2, 40, "اسم المجموعة مطلوب"), min: z.number().int().min(0), max: z.number().int().min(1).max(20),
  options: z.array(z.object({ id: uuid.nullable(), name: text(1, 40, "اسم الخيار مطلوب"), price: z.number({ error: "سعر غير صالح" }).int().min(0), available: z.boolean() })).min(1, "أضف خيارًا واحدًا على الأقل").max(30),
}).refine((g) => g.min <= g.max, { path: ["min"], message: "الحد الأدنى أكبر من الأقصى" })
  .refine((g) => g.min <= g.options.length, { path: ["min"], message: "الحد الأدنى أكبر من عدد الخيارات" });
export const invite = z.object({ email, role: z.enum(["manager", "staff", "kitchen"]), branch_id: uuid.nullable() });
export const id = uuid;

/** أول رسالة لكل حقل، بمفتاح مثل "options.0.name" */
export const fieldErrors = (error: z.ZodError) => {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[issue.path.join(".")] ??= issue.message;
  return out;
};
