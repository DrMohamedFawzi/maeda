import { describe, expect, it } from "vitest";
import { categoryOpen, isOpen, nextOpening, pickupSlots } from "@/lib/hours";
import { money, parseMoney, toInput, totals } from "@/lib/money";
import { safeNext } from "@/lib/safe-next";
import { phone, publicOrder } from "@/lib/validators";

describe("المال", () => {
  it("يعرض ويقرأ حسب خانات العملة", () => {
    expect(money(2800, "ILS")).toBe("28 ₪");
    expect(money(2850, "ILS")).toBe("28.50 ₪");
    expect(money(1250, "JOD")).toBe("1.250 د.أ");
    expect(parseMoney("12.5", "ILS")).toBe(1250);
    expect(parseMoney("١٢٫٥", "JOD")).toBe(12500);
    expect(parseMoney("0.29", "ILS")).toBe(29);
    for (const bad of ["", "-1", "1.234", "abc", "1e5"]) expect(parseMoney(bad, "ILS")).toBeNull();
    expect(toInput(1250, "ILS")).toBe("12.5");
  });
  it("الضريبة شاملة وغير شاملة", () => {
    expect(totals(6600, 16, true)).toEqual({ subtotal: 6600, tax: 910, total: 6600 });
    expect(totals(1000, 15, false)).toEqual({ subtotal: 1000, tax: 150, total: 1150 });
  });
});

describe("ساعات العمل", () => {
  const late = { thu: [{ open: "18:00", close: "02:00" }] };
  const tz = "Asia/Hebron"; // UTC+3 في أكتوبر 2026 قبل التوقيت الشتوي
  it("تعمل بعد منتصف الليل", () => {
    expect(isOpen(late, tz, new Date("2026-10-01T22:30:00Z"))).toBe(true); // 01:30 الجمعة
    expect(isOpen(late, tz, new Date("2026-10-01T23:00:00Z"))).toBe(false); // 02:00
    expect(isOpen(late, tz, new Date("2026-10-01T14:59:00Z"))).toBe(false); // 17:59
  });
  it("موعد الفتح التالي", () => {
    expect(nextOpening(late, tz, new Date("2026-10-01T10:00:00Z"))?.toISOString()).toBe("2026-10-01T15:00:00.000Z");
    expect(nextOpening({}, tz)).toBeNull();
  });
  it("مواعيد الاستلام لا تتجاوز الإغلاق", () => {
    const slots = pickupSlots(late, tz, 20, new Date("2026-10-01T22:05:00Z")).map((d) => d.toISOString().slice(11, 16));
    expect(slots).toEqual(["22:30", "22:45"]);
  });
  it("قسم الفطور", () => {
    expect(categoryOpen("07:00", "11:00", tz, new Date("2026-10-01T05:00:00Z"))).toBe(true);
    expect(categoryOpen("07:00", "11:00", tz, new Date("2026-10-01T08:00:00Z"))).toBe(false);
  });
});

describe("المدخلات", () => {
  it("تطبيع رقم الجوال", () => {
    expect(phone.parse("٠٥٩٩-123 456")).toBe("0599123456");
    expect(phone.safeParse("12").success).toBe(false);
  });
  it("حقل سعر زائد لا يمر مع الطلب", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const parsed = publicOrder.parse({ type: "dine_in", branch: id, table: "abcd1234", key: id, items: [{ item_id: id, quantity: 1, option_ids: [], price: 1 }] });
    expect(parsed.items[0]).not.toHaveProperty("price");
  });
});

describe("التحويل بعد الدخول", () => {
  it("يقبل المسار الداخلي فقط", () => {
    expect(safeNext("/invite/abc?x=1")).toBe("/invite/abc?x=1");
    for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "/\t/evil.com", null]) expect(safeNext(bad)).toBe("/dashboard");
  });
});
