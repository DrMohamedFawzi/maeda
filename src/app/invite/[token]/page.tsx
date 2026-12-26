import type { Metadata } from "next";
import { Alert, Button, ButtonLink } from "@/components/ui";
import { signOut } from "@/features/auth/actions";
import { AcceptInvite, AuthFrame } from "@/features/auth/forms";
import { ROLE } from "@/lib/labels";
import { getUser } from "@/lib/session";
import { publicClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";
import { token as tokenSchema } from "@/lib/validators";

export const metadata: Metadata = { title: "دعوة انضمام", robots: { index: false, follow: false } };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data } = tokenSchema.safeParse(token).success ? await publicClient().rpc("get_invitation", { p_token: token }) : { data: null };
  const invite = data as { restaurant: string; role: Role; email: string; branch: string | null } | null;
  if (!invite) return <AuthFrame title="الدعوة غير صالحة"><p>انتهت صلاحيتها أو أُلغيت أو استُخدمت. اطلب من مدير المطعم دعوة جديدة.</p></AuthFrame>;

  const user = await getUser();
  const next = `/invite/${token}`;
  return (
    <AuthFrame title={`انضم إلى ${invite.restaurant}`} note={`بدور ${ROLE[invite.role]}، ${invite.branch ?? "كل الفروع"}`}>
      {!user ? <><p>ادخل أو أنشئ حسابًا بالبريد <strong className="ltr">{invite.email}</strong> لقبول الدعوة.</p><ButtonLink href={`/auth/register?${new URLSearchParams({ next, email: invite.email })}`}>إنشاء حساب</ButtonLink><ButtonLink variant="outline" href={`/auth/login?next=${encodeURIComponent(next)}`}>لدي حساب</ButtonLink></>
        : user.email?.toLowerCase() === invite.email ? <AcceptInvite token={token} />
        : <><Alert tone="warn">أنت داخل بحساب <span className="ltr">{user.email}</span>، والدعوة للبريد <span className="ltr">{invite.email}</span>.</Alert><form action={signOut}><Button type="submit" variant="outline">الخروج والدخول بالبريد الصحيح</Button></form></>}
    </AuthFrame>
  );
}
