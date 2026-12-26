import "server-only";
import { ROLE } from "./labels";
import type { Role } from "./types";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** يعيد false إن لم يُضبط Resend أو فشل الإرسال؛ عندها تعرض الواجهة الرابط للنسخ. */
export async function sendInvite({ to, restaurant, role, url }: { to: string; restaurant: string; role: Role; url: string }) {
  const { RESEND_API_KEY: key, EMAIL_FROM: from } = process.env;
  if (!key || !from) return false;
  const html = `<div dir="rtl" style="font-family:Tahoma,sans-serif;font-size:16px;line-height:1.7;color:#1c1917;max-width:480px;margin:auto">
<p>دعاك مطعم <strong>${esc(restaurant)}</strong> للعمل على نظام الطلبات بصفة ${ROLE[role]}.</p>
<p><a href="${esc(url)}" style="display:inline-block;background:#b91c1c;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none">قبول الدعوة</a></p>
<p style="color:#57534e;font-size:14px">الرابط صالح 7 أيام ولهذا البريد فقط. إن لم تتوقع الدعوة فتجاهلها.</p></div>`;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject: `دعوة للانضمام إلى ${restaurant}`.replace(/[\r\n]/g, " "), html }), signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) console.error("resend", response.status);
    return response.ok;
  } catch (error) { console.error("resend", error); return false; }
}
