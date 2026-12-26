"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/ui/toast";
import { toAppError, type AppError } from "@/lib/errors";
import { browserClient } from "@/lib/supabase/browser";

export const ORDER_COLUMNS =
  "id,number,type,status,payment_status,payment_method,table_label,customer_name,customer_phone,pickup_at,subtotal,tax,total,note,cancel_reason,cancel_note,created_at,accepted_at,ready_at,created_by," +
  "order_items(id,name_snapshot,quantity,unit_price,line_total,note,modifiers_snapshot,position)";

export async function rpc<T = unknown>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await browserClient().rpc(name, args);
  if (error) throw toAppError(error);
  return data as T;
}

/** كل إجراء على طلب: نفّذ، ثم أعد الجلب نجح أم فشل، لأن التعارض يعني أن ما على الشاشة قديم. */
export function useOrderAction(onDone?: () => void) {
  const client = useQueryClient();
  return useMutation<unknown, AppError, { name: string; args: Record<string, unknown>; message?: string }>({
    mutationFn: ({ name, args }) => rpc(name, args),
    onSuccess: (_, { message }) => { if (message) toast(message); onDone?.(); },
    onError: (e) => toast(e.message ?? "انقطع الاتصال. حاول مرة أخرى.", true),
    onSettled: () => client.invalidateQueries({ predicate: (q) => ["orders", "kitchen", "order"].includes(String(q.queryKey[0])) }),
  });
}
