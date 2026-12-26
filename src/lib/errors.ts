// رموز ترميها قاعدة البيانات عبر app.fail → رسالة للمستخدم ورمز HTTP
const CODES: Record<string, [status: number, message: string]> = {
  UNAUTHENTICATED: [401, "سجّل دخولك للمتابعة."],
  FORBIDDEN: [403, "لا تملك صلاحية لهذا الإجراء."],
  BRANCH_NOT_FOUND: [404, "هذا الفرع غير متاح."],
  ORDER_NOT_FOUND: [404, "الطلب غير موجود."],
  ITEM_NOT_FOUND: [404, "الصنف غير موجود أو تم حذفه."],
  ORDER_BRANCH_CLOSED: [409, "المطعم لا يستقبل طلبات الآن."],
  ITEM_UNAVAILABLE: [409, "صنف في سلتك لم يعد متوفرًا."],
  ORDER_TYPE_UNAVAILABLE: [409, "هذا النوع من الطلبات متوقف في الفرع حاليًا."],
  ORDER_CONFLICT: [409, "تم تحديث هذا الطلب من جهاز آخر."],
  PAYMENT_REQUIRED: [409, "سجّل الدفع قبل تسليم الطلب."],
  TOO_MANY_PENDING: [429, "لهذه الطاولة عدة طلبات بانتظار القبول. انتظر قليلًا أو كلّم الكاشير."],
  RATE_LIMITED: [429, "محاولات كثيرة. حاول بعد دقائق."],
  TABLE_INVALID: [422, "رمز الطاولة غير صالح. امسح رمز QR من جديد."],
  CUSTOMER_REQUIRED: [422, "أدخل اسمك ورقم جوال صحيحًا."],
  PICKUP_TIME_INVALID: [422, "وقت الاستلام خارج ساعات العمل. اختر وقتًا آخر."],
  CART_INVALID: [422, "السلة فارغة أو فيها كمية غير صالحة."],
  OPTIONS_INVALID: [422, "خيارات أحد الأصناف تغيّرت. احذفه من السلة وأضفه من جديد."],
  SLUG_TAKEN: [409, "هذا الرابط مستخدم. جرّب غيره."],
  RESTAURANT_LIMIT: [409, "وصلت إلى الحد الأقصى: خمسة مطاعم للحساب."],
  CONFIRM_MISMATCH: [422, "الرابط المكتوب لا يطابق رابط المطعم."],
  OPTIONS_TOO_FEW: [422, "عدد الخيارات أقل من الحد الأدنى للاختيار."],
  ALREADY_MEMBER: [409, "هذا الشخص عضو في المطعم مسبقًا."],
  INVITE_INVALID: [404, "انتهت صلاحية الدعوة أو استُخدمت من قبل."],
  INVITE_EMAIL_MISMATCH: [403, "هذه الدعوة لبريد آخر. ادخل بالبريد الذي وصلته الدعوة."],
  RANGE_INVALID: [422, "اختر فترة لا تزيد عن سنة."],
  INVALID_TIMEZONE: [422, "المنطقة الزمنية غير معروفة."],
};

export type AppError = { code: string; status: number; message: string; detail?: string };
type DbError = { code?: string; message?: string; details?: string | null };

export function toAppError(error: DbError | null | undefined): AppError {
  const known = error?.message ? CODES[error.message] : undefined;
  if (known) return { code: error!.message!, status: known[0], message: known[1], detail: error!.details || undefined };
  if (error?.code === "42501") return { code: "FORBIDDEN", status: 403, message: CODES.FORBIDDEN![1] };
  if (error?.code === "23505") return { code: "DUPLICATE", status: 409, message: "هذا الاسم مستخدم مسبقًا." };
  if (error?.code === "23514" || error?.code === "22P02") return { code: "INVALID", status: 422, message: "إحدى القيم غير صالحة. راجع البيانات." };
  return { code: "UNKNOWN", status: 500, message: "حدث خطأ غير متوقع. حاول مرة أخرى." };
}
export const appError = (code: string): AppError => toAppError({ message: code });
