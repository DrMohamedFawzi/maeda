import type { Metadata } from "next";
import { ResetForm } from "@/features/auth/forms";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "كلمة مرور جديدة", robots: { index: false } };
export default async function ResetPage() { await requireUser("/auth/reset-password"); return <ResetForm />; }
