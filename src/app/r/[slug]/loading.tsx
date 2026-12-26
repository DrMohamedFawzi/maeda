import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="جارٍ تحميل القائمة" className="mx-auto grid max-w-[72rem] gap-4 px-4 pt-6">
      <Skeleton className="h-16 w-2/3" /><Skeleton className="h-12" />
      {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-24" />)}
    </div>
  );
}
