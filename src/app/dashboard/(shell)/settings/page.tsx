import type { Metadata } from "next";
import { ButtonLink, PageHead } from "@/components/ui";
import { SettingsForm } from "@/features/admin/settings-form";
import { requireRestaurant } from "@/lib/session";

export const metadata: Metadata = { title: "الإعدادات" };

export default async function SettingsPage() {
  const { restaurant } = await requireRestaurant("owner");
  return <><PageHead title="الإعدادات"><ButtonLink variant="outline" href="/dashboard/settings/audit">سجل التدقيق</ButtonLink></PageHead><SettingsForm key={restaurant.id} restaurant={restaurant} /></>;
}
