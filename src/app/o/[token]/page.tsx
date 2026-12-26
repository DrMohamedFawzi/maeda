import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Providers } from "@/components/providers";
import { Tracker } from "@/features/tracking/tracker";
import { publicClient } from "@/lib/supabase/server";
import type { Tracking } from "@/lib/types";
import { token as tokenSchema } from "@/lib/validators";

export const metadata: Metadata = { title: "تتبع الطلب", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function TrackingPage({ params }: { params: Promise<{ token: string }> }) {
  const token = tokenSchema.safeParse((await params).token);
  if (!token.success) notFound();
  const { data, error } = await publicClient().rpc("get_order_tracking", { p_token: token.data });
  if (error) throw new Error("get_order_tracking", { cause: error });
  if (!data) notFound();
  return <Providers><Tracker token={token.data} initial={data as Tracking} /></Providers>;
}
