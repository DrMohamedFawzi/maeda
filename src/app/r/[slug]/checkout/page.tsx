import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Checkout } from "@/features/menu/checkout";
import { getMenu } from "@/lib/menu";

export const metadata: Metadata = { title: "إتمام الطلب", robots: { index: false } };

export default async function CheckoutPage({ params }: { params: Promise<{ slug: string }> }) {
  const menu = await getMenu((await params).slug);
  if (!menu?.branches.length) notFound();
  return <main id="main" className="mx-auto max-w-xl px-4 pb-16 pt-4 sm:px-6"><Checkout menu={menu} /></main>;
}
