"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { browserClient, POLL_SECONDS } from "@/lib/supabase/browser";

/**
 * يستمع لقناة الفرع الخاصة. الرسالة لا تحمل بيانات، بل تطلب تحديث الاستعلام.
 * عند الانقطاع يعود الاعتماد على التحديث الدوري، وعند عودة الاتصال تُجلب القائمة كاملة.
 */
export function useBranchChannel(branchId: string, queryKey: string) {
  const client = useQueryClient();
  const [live, setLive] = useState(false);
  useEffect(() => {
    const supabase = browserClient();
    const refresh = () => void client.invalidateQueries({ queryKey: [queryKey, branchId] });
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let stopped = false;
    void supabase.realtime.setAuth().then(() => {
      if (stopped) return;
      channel = supabase.channel(`branch:${branchId}`, { config: { private: true } })
        .on("broadcast", { event: "order" }, refresh)
        .subscribe((status) => { setLive(status === "SUBSCRIBED"); if (status === "SUBSCRIBED") refresh(); });
    });
    return () => { stopped = true; if (channel) void supabase.removeChannel(channel); };
  }, [branchId, client, queryKey]);
  return { live, interval: live ? 30_000 : POLL_SECONDS * 1000 };
}
