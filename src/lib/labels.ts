import type { CancelReason, Day, OrderStatus, OrderType, PaymentMethod, PaymentStatus, Role } from "./types";

export const RANK: Record<Role, number> = { kitchen: 1, staff: 2, manager: 3, owner: 4 };
export const ROLE: Record<Role, string> = { kitchen: "مطبخ", staff: "كاشير", manager: "مدير", owner: "مالك" };
export const STATUS: Record<OrderStatus, string> = {
  pending: "بانتظار القبول", accepted: "مقبول", preparing: "قيد التحضير", ready: "جاهز", completed: "سُلّم", cancelled: "ملغى",
};
export const TYPE: Record<OrderType, string> = { dine_in: "طاولة", pickup: "استلام" };
export const PAYMENT: Record<PaymentStatus, string> = { unpaid: "غير مدفوع", paid: "مدفوع", refunded: "مسترد" };
export const METHOD: Record<PaymentMethod, string> = { cash: "نقدًا", card_terminal: "شبكة" };
export const REASON: Record<CancelReason, string> = {
  out_of_stock: "صنف نفد", customer_request: "طلب الزبون", duplicate: "طلب مكرر", other: "سبب آخر",
};
export const TAG: Record<string, string> = { spicy: "حار", vegetarian: "نباتي", new: "جديد", popular: "الأكثر طلبًا" };
export const DAY: Record<Day, string> = {
  sun: "الأحد", mon: "الاثنين", tue: "الثلاثاء", wed: "الأربعاء", thu: "الخميس", fri: "الجمعة", sat: "السبت",
};
