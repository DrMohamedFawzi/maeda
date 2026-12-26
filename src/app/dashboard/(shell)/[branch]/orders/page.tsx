import type { Metadata } from "next";
import { OrdersBoard } from "@/features/board/orders-board";
import { RANK } from "@/lib/labels";
import { requireBranch } from "@/lib/session";

export const metadata: Metadata = { title: "الطلبات" };

export default async function OrdersPage({ params }: { params: Promise<{ branch: string }> }) {
  const { branch, role, restaurant } = await requireBranch((await params).branch, "staff");
  return <OrdersBoard key={branch.id} currency={restaurant.currency} isManager={RANK[role] >= 3}
    branch={{ id: branch.id, name: branch.name, timezone: branch.timezone, accepting: branch.accepting_orders }} />;
}
