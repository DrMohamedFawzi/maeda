import type { Metadata } from "next";
import { RegisterForm } from "@/features/auth/forms";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "حساب جديد" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string; email?: string }> }) {
  const { next, email } = await searchParams;
  return <RegisterForm next={safeNext(next)} email={typeof email === "string" ? email.slice(0, 200) : undefined} />;
}
