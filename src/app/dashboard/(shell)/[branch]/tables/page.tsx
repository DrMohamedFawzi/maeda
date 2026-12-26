import type { Metadata } from "next";
import QRCode from "qrcode";
import { PageHead } from "@/components/ui";
import { TablesManager } from "@/features/admin/tables-manager";
import { appUrl } from "@/lib/env";
import { requireBranch } from "@/lib/session";
import { userClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "الطاولات" };

export default async function TablesPage({ params }: { params: Promise<{ branch: string }> }) {
  const { branch, restaurant } = await requireBranch((await params).branch, "manager");
  const { data, error } = await (await userClient()).from("tables").select("id,label,code,seats,is_active").eq("branch_id", branch.id).order("created_at").order("label");
  if (error) throw new Error("tables", { cause: error });
  const byLabel = new Intl.Collator("ar", { numeric: true });
  const tables = await Promise.all(data.sort((a, b) => byLabel.compare(a.label, b.label)).map(async ({ code, ...t }) => ({
    ...t, qr: await QRCode.toString(`${appUrl()}/r/${restaurant.slug}/t/${code}`, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1c1917", light: "#ffffff" } }),
  })));
  return (
    <>
      <div className="no-print"><PageHead title="الطاولات" note={`${branch.name}. لكل طاولة رمز يفتح القائمة ويثبت رقمها في الطلب.`} /></div>
      <TablesManager branchId={branch.id} restaurant={restaurant.name} tables={tables} published={restaurant.is_published} />
    </>
  );
}
