import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import { Shell } from "@/features/admin/shell";
import { currentMembership, getMemberships, getUser } from "@/lib/session";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const [current, memberships, user] = [await currentMembership(), await getMemberships(), await getUser()];
  return (
    <Providers>
      <Shell current={current.restaurant.id} userName={(user?.user_metadata.full_name as string) || user?.email || ""}
        restaurants={memberships.map((m) => ({ id: m.restaurant.id, name: m.restaurant.name, role: m.role, wide: !m.branch_id, branches: m.branches.map((b) => ({ id: b.id, name: b.name })) }))}>
        {children}
      </Shell>
    </Providers>
  );
}
