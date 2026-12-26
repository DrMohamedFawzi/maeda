// لغة مشتركة بين المتصفح والخادم في الوضع المحلي: وصف الاستعلام كبيانات، لا كنص SQL.
export type Filter = { column: string; op: "eq" | "is" | "in" | "ilike"; value: unknown };
export type TableQuery = {
  kind: "table"; table: string; action: "select" | "insert" | "update" | "delete"; columns: string; filters: Filter[];
  order: { column: string; ascending: boolean }[]; limit?: number; offset?: number; count?: boolean; head?: boolean; body?: unknown;
};
export type RpcQuery = { kind: "rpc"; name: string; args: Record<string, unknown> };
export type Query = TableQuery | RpcQuery;
export type DbError = { code: string; message: string; details: string | null };
export type Reply = { data: unknown; error: DbError | null; count: number | null };

export const isLocal = !process.env.NEXT_PUBLIC_SUPABASE_URL;
