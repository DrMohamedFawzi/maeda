import type { Metadata } from "next";
import Link from "next/link";
import { Badge, ButtonLink, PageHead } from "@/components/ui";
import { isOpen } from "@/lib/hours";
import { requireRestaurant } from "@/lib/session";

export const metadata: Metadata = { title: "الفروع" };

export default async function BranchesPage() {
  const { branches, role } = await requireRestaurant("manager");
  return (
    <>
      <PageHead title="الفروع" note="كل فرع له ساعاته وطاولاته وضريبته، والقائمة مشتركة.">{role === "owner" && <ButtonLink href="/dashboard/branches/new">فرع جديد</ButtonLink>}</PageHead>
      <ul className="divide-y divide-line rounded-md border border-line bg-surface">
        {branches.map((b) => (
          <li key={b.id}><Link href={`/dashboard/branches/${b.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 hover:bg-sand">
            <span className="min-w-0 flex-1 basis-60"><span className="block font-medium">{b.name}</span><span className="text-sm text-ink-soft">{b.address}</span></span>
            {!b.is_active ? <Badge tone="bad">متوقف</Badge> : !b.accepting_orders ? <Badge tone="warn">لا يستقبل الآن</Badge> : isOpen(b.opening_hours, b.timezone) ? <Badge tone="ok">مفتوح</Badge> : <Badge>مغلق الآن</Badge>}
          </Link></li>
        ))}
      </ul>
    </>
  );
}
