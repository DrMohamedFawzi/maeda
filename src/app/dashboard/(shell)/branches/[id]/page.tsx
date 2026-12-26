import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { BranchForm } from "@/features/admin/branch-form";
import { requireBranch, requireRestaurant } from "@/lib/session";

export const metadata: Metadata = { title: "الفرع" };

export default async function BranchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "new") {
    const { branches } = await requireRestaurant("owner");
    return <><PageHead title="فرع جديد" /><BranchForm branch={null} isOwner timezone={branches[0]?.timezone ?? "Asia/Hebron"} /></>;
  }
  const { branch, role } = await requireBranch(id, "manager");
  return <><PageHead title={branch.name} /><BranchForm branch={branch} isOwner={role === "owner"} timezone={branch.timezone} /></>;
}
