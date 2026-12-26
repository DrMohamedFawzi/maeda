import type { Metadata } from "next";
import { ForgotForm } from "@/features/auth/forms";

export const metadata: Metadata = { title: "استعادة كلمة المرور", robots: { index: false } };
export default function ForgotPage() { return <ForgotForm />; }
