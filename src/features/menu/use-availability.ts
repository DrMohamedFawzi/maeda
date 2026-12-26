"use client";
import { useQuery } from "@tanstack/react-query";
import { browserClient } from "@/lib/supabase/browser";
import type { Availability } from "@/lib/types";

export const useAvailability = (branchId: string) =>
  useQuery({
    queryKey: ["availability", branchId],
    queryFn: async () => {
      const { data, error } = await browserClient().rpc("get_public_availability", { p_branch: branchId });
      if (error) throw error;
      return data as Availability | null;
    },
    refetchInterval: 60_000,
  });
