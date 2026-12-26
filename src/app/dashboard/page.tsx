import { redirect } from "next/navigation";
import { RANK } from "@/lib/labels";
import { currentMembership } from "@/lib/session";

export default async function DashboardPage() {
  const { role, branches } = await currentMembership();
  const branch = branches.find((b) => b.is_active) ?? branches[0];
  if (!branch) redirect("/dashboard/branches");
  redirect(`/dashboard/${branch.id}/${RANK[role] >= 2 ? "orders" : "kitchen"}`);
}
