import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/forms";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "الدخول", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return <LoginForm next={safeNext(next)} failed={error === "link"} />;
}
