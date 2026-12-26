"use client";
import { useState, useTransition } from "react";
import { toast } from "@/components/ui/toast";
import type { Result } from "@/lib/action";

/** حالة موحدة لإرسال أي Server Action: انشغال، أخطاء حقول، ورسالة. */
export function useSubmit() {
  const [busy, start] = useTransition();
  const [fields, setFields] = useState<Record<string, string>>({});
  const submit = <T,>(call: () => Promise<Result<T>>, onDone?: (data: T) => void) => start(async () => {
    try {
      const result = await call();
      if (result.ok) { setFields({}); onDone?.(result.data); return; }
      const found = result.fields ?? {};
      setFields(found);
      toast(result.error, true);
      document.getElementById(Object.keys(found)[0] ?? "")?.focus();
    } catch (error) {
      if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_")) throw error;
      toast("انقطع الاتصال. حاول مرة أخرى.", true);
    }
  });
  return { busy, fields, submit };
}
