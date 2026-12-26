import type { Metadata } from "next";
import { Providers } from "@/components/providers";
import { KitchenView } from "@/features/kitchen/kitchen-view";
import { RANK } from "@/lib/labels";
import { requireBranch } from "@/lib/session";

export const metadata: Metadata = { title: "المطبخ" };

export default async function KitchenPage({ params }: { params: Promise<{ branch: string }> }) {
  const { branch, role } = await requireBranch((await params).branch, "kitchen");
  return (
    <Providers>
      <KitchenView branch={{ id: branch.id, name: branch.name, timezone: branch.timezone }} exitHref={RANK[role] >= 2 ? `/dashboard/${branch.id}/orders` : null} />
    </Providers>
  );
}
