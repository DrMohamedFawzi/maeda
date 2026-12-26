// بيانات تجربة: npm run seed   (على مشروع Supabase للتطوير فقط)
// يحتاج في .env.local: SEED_PASSWORD (10 أحرف فأكثر) و SEED_CONFIRM=مضيف مشروع Supabase نفسه
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: service, NEXT_PUBLIC_SUPABASE_ANON_KEY: anon, SEED_PASSWORD: password, SEED_CONFIRM } = process.env;
if (!url || !service || !anon) throw new Error("املأ متغيرات Supabase في .env.local أولًا.");
if (!password || password.length < 10) throw new Error("ضع SEED_PASSWORD من 10 أحرف على الأقل.");
if (SEED_CONFIRM !== new URL(url).host) throw new Error(`للتأكيد أنه ليس مشروع الإنتاج ضع SEED_CONFIRM=${new URL(url).host}`);

const off = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, service, off);
const must = ({ data, error }) => { if (error) throw new Error(error.message, { cause: error }); return data; };
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const PEOPLE = { owner: "سامر عوض", manager: "هبة نصار", cashier: "رامي خليل", kitchen: "أبو يوسف" };
const ids = {};
for (const [key, full_name] of Object.entries(PEOPLE)) {
  ids[key] = must(await admin.auth.admin.createUser({ email: `${key}@example.test`, password, email_confirm: true, user_metadata: { full_name } })).user.id;
}
const owner = createClient(url, anon, off);
must(await owner.auth.signInWithPassword({ email: "owner@example.test", password }));

const hours = Object.fromEntries(["sun", "mon", "tue", "wed", "thu", "fri", "sat"].map((d) => [d, [{ open: "00:00", close: "00:00" }]]));
const { restaurant_id: rid, branch_id: bid } = must(await owner.rpc("create_restaurant", {
  p_name: "مطعم التجربة", p_slug: "demo", p_currency: "ILS", p_city: "رام الله", p_branch_name: "الرئيسي", p_address: "شارع ركب، مقابل البلدية", p_phone: "022950000",
  p_timezone: "Asia/Hebron", p_hours: hours, p_tax_rate: 16, p_include_tax: true, p_template: "empty",
}));
must(await owner.from("restaurants").update({ is_published: true, description: "برجر ومشاوٍ عربية على الفحم، ومقبلات تُحضّر كل صباح." }).eq("id", rid));
must(await owner.from("branches").insert({ restaurant_id: rid, name: "المول", address: "الطابق الثاني، ساحة المطاعم", opening_hours: hours, tax_rate: 16, prices_include_tax: true }));

const group = async (name, min, max, options) => must(await owner.rpc("save_modifier_group", { p_id: null, p_restaurant: rid, p_name: name, p_min: min, p_max: max, p_options: options.map(([n, p]) => ({ id: null, name: n, price: p * 100, available: true })) }));
const size = await group("الحجم", 1, 1, [["عادي", 0], ["كبير", 6]]);
const extras = await group("إضافات", 0, 4, [["جبنة شيدر", 4], ["بصل مكرمل", 3], ["فطر", 4], ["هالبينو", 2]]);
const cook = await group("درجة الطهي", 1, 1, [["متوسط", 0], ["مطهو جيدًا", 0]]);
const cup = await group("حجم الكوب", 1, 1, [["صغير", 0], ["كبير", 3]]);

const MENU = [
  ["مقبلات", [], [["حمص بطحينة", "حمص مهروس مع طحينة وزيت زيتون بلدي", 14, ["vegetarian"]], ["متبل", "باذنجان مشوي على الفحم وطحينة", 15, ["vegetarian"]], ["فتوش", "خس وبندورة وخبز محمص ودبس رمان", 18, ["vegetarian"]], ["كبة مقلية", "خمس حبات محشوة باللحم والصنوبر", 24, []], ["بطاطا حارة", "مكعبات مقلية بالثوم والكزبرة", 16, ["spicy", "vegetarian"]], ["شوربة عدس", "تقدّم مع الليمون والخبز المحمص", 12, ["vegetarian"]], ["ورق عنب", "عشر حبات محشوة بالأرز، باردة", 20, ["vegetarian"]]]],
  ["أطباق رئيسية", [cook], [["مشاوي مشكلة", "كباب وشقف وشيش طاووق مع خضار مشوية", 62, ["popular"]], ["شيش طاووق", "ثلاثة أسياخ دجاج متبلة بالثوم واللبن", 45, []], ["كباب حلبي", "لحم مفروم بالفلفل الأحمر والصنوبر", 52, ["spicy"]], ["مسخن رول", "دجاج وبصل بالسماق في خبز شراك", 34, ["new"]], ["فخارة لحم", "لحم وخضار بصلصة البندورة في الفرن", 58, []], ["ستيك فيليه", "250 غم مع خضار سوتيه", 85, []]]],
  ["برجر", [size, extras], [["برجر لحم كلاسيك", "150 غم لحم طازج وشيدر وخس وبندورة", 32, ["popular"]], ["برجر دجاج مقرمش", "صدر دجاج مقلي وصوص ثوم", 29, []], ["برجر حار", "لحم وهالبينو وصوص شطة منزلي", 35, ["spicy"]], ["برجر الفطر", "لحم وفطر سوتيه وجبنة سويسرية", 37, []], ["برجر حلوم", "حلوم مشوي وبندورة وريحان", 28, ["vegetarian"]], ["برجر دوبل", "قطعتا لحم 300 غم وشيدر مضاعف", 46, []], ["برجر الفحم", "لحم مشوي على الفحم وبصل مكرمل", 39, ["new"]]]],
  ["مشروبات ساخنة", [cup], [["قهوة عربية", "بالهيل", 8, []], ["إسبريسو", "جرعة مزدوجة", 9, []], ["كابتشينو", "", 14, []], ["لاتيه", "", 15, []], ["شاي بالنعنع", "", 7, []], ["زهورات", "بابونج وميرمية وورد", 9, []]]],
  ["مشروبات باردة", [], [["ليمون ونعنع", "ليمون طازج", 13, ["popular"]], ["عصير برتقال", "يُعصر عند الطلب", 15, []], ["آيس لاتيه", "", 17, []], ["كولا", "علبة 330 مل", 6, []], ["مياه غازية", "زجاجة 330 مل", 7, []], ["ماء", "500 مل", 4, []], ["عصير رمان", "في الموسم", 18, []]]],
  ["حلويات", [], [["كنافة نابلسية", "تُخبز عند الطلب، 15 دقيقة", 20, ["popular"]], ["مهلبية", "بماء الزهر والفستق", 14, []], ["كعكة شوكولاتة", "دافئة مع بوظة فانيلا", 24, []], ["بسبوسة", "مع القشطة", 15, []], ["أم علي", "بالمكسرات والقرفة", 19, []], ["بوظة عربية", "بالمستكة والفستق", 16, []], ["فواكه موسمية", "صحن لشخصين", 28, ["vegetarian"]]]],
];
const items = [];
for (const [position, [name, groups, list]] of MENU.entries()) {
  must(await owner.from("menu_categories").insert({ restaurant_id: rid, name, position }));
  const category = must(await owner.from("menu_categories").select("id").eq("restaurant_id", rid).eq("name", name).single()).id;
  for (const [n, description, price, tags] of list) {
    const id = must(await owner.rpc("save_menu_item", { p_id: null, p_restaurant: rid, p_groups: groups, p_item: { category_id: category, name: n, description, price: price * 100, tags, is_active: true, calories: null, image_path: null } }));
    items.push({ id, groups });
  }
}
must(await owner.from("tables").insert(Array.from({ length: 12 }, (_, i) => ({ branch_id: bid, label: String(i + 1), seats: pick([2, 4, 6]) }))));
must(await admin.from("restaurant_members").insert([["manager", "manager", null], ["cashier", "staff", bid], ["kitchen", "kitchen", bid]].map(([k, role, branch_id]) => ({ restaurant_id: rid, user_id: ids[k], role, branch_id }))));

const options = must(await owner.from("modifier_options").select("id,group_id").eq("restaurant_id", rid));
const required = new Set([size, cook, cup]);
const tables = must(await owner.from("tables").select("id").eq("branch_id", bid));
for (let i = 0; i < 150; i++) {
  const lines = Array.from({ length: 1 + Math.floor(Math.random() * 4) }, () => { const item = pick(items); return { item_id: item.id, quantity: pick([1, 1, 1, 2]), note: "", option_ids: item.groups.filter((g) => required.has(g)).map((g) => pick(options.filter((o) => o.group_id === g)).id) }; });
  const order = must(await owner.rpc("create_manual_order", { p_branch: bid, p_type: i % 3 ? "dine_in" : "pickup", p_table: i % 3 ? pick(tables).id : null, p_name: "", p_phone: "", p_items: lines, p_note: "", p_key: randomUUID() }));
  if (i % 15 === 0) { must(await owner.rpc("cancel_order", { p_order: order.id, p_reason: "customer_request" })); }
  else {
    for (const p_action of ["start", "ready"]) must(await owner.rpc("transition_order", { p_order: order.id, p_action }));
    must(await owner.rpc("record_payment", { p_order: order.id, p_method: pick(["cash", "cash", "card_terminal"]) }));
    must(await owner.rpc("transition_order", { p_order: order.id, p_action: "complete" }));
  }
  // توزيع الطلبات على 14 يومًا مضت كي تظهر في التقارير
  const at = new Date(); at.setUTCDate(at.getUTCDate() - 1 - (i % 14)); at.setUTCHours(pick([8, 9, 10, 10, 11, 14, 15, 16, 16, 17, 17, 18]), Math.floor(Math.random() * 60));
  const later = (m) => new Date(at.getTime() + m * 60_000).toISOString();
  must(await admin.from("orders").update({ created_at: at.toISOString(), accepted_at: later(1), ready_at: later(8 + Math.random() * 14), business_date: at.toISOString().slice(0, 10), number: 1000 + i }).eq("id", order.id));
}
console.log("تم. القائمة: /r/demo   الدخول: owner / manager / cashier / kitchen @example.test بكلمة SEED_PASSWORD");
