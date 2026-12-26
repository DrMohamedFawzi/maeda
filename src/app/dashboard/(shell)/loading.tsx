import { Skeleton } from "@/components/ui";

export default function Loading() {
  return <div role="status" aria-label="جارٍ التحميل" className="grid gap-4"><Skeleton className="h-10 w-48" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>;
}
