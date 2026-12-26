import type { Filter, Query, Reply, TableQuery } from "./protocol";

type Send = (query: Query) => Promise<Reply>;

/** الجزء الذي يستخدمه المشروع من واجهة supabase-js، ليعمل الكود نفسه في الوضعين. */
class Builder implements PromiseLike<Reply> {
  private query: TableQuery;
  private one: "single" | "maybe" | null = null;
  constructor(private send: Send, table: string) {
    this.query = { kind: "table", table, action: "select", columns: "*", filters: [], order: [] };
  }
  select(columns = "*", options: { count?: string; head?: boolean } = {}) { Object.assign(this.query, { columns, count: !!options.count, head: !!options.head }); return this; }
  insert(body: unknown) { Object.assign(this.query, { action: "insert", body }); return this; }
  update(body: unknown) { Object.assign(this.query, { action: "update", body }); return this; }
  delete() { this.query.action = "delete"; return this; }
  private filter(column: string, op: Filter["op"], value: unknown) { this.query.filters.push({ column, op, value }); return this; }
  eq(column: string, value: unknown) { return this.filter(column, "eq", value); }
  is(column: string, value: null) { return this.filter(column, "is", value); }
  in(column: string, value: unknown[]) { return this.filter(column, "in", value); }
  ilike(column: string, value: string) { return this.filter(column, "ilike", value); }
  order(column: string, options: { ascending?: boolean } = {}) { this.query.order.push({ column, ascending: options.ascending !== false }); return this; }
  limit(n: number) { this.query.limit = n; return this; }
  range(from: number, to: number) { this.query.offset = from; this.query.limit = to - from + 1; return this; }
  single() { this.one = "single"; return this; }
  maybeSingle() { this.one = "maybe"; return this; }
  then<A = Reply, B = never>(ok?: ((r: Reply) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return this.send(this.query).then((r) => {
      if (!this.one || r.error || !Array.isArray(r.data)) return r;
      if (r.data.length === 1) return { ...r, data: r.data[0] };
      if (r.data.length === 0 && this.one === "maybe") return { ...r, data: null };
      return { ...r, data: null, error: { code: "PGRST116", message: "expected one row", details: null } };
    }).then(ok, bad);
  }
}

export const queries = (send: Send) => ({
  from: (table: string) => new Builder(send, table),
  rpc: (name: string, args: Record<string, unknown> = {}) => send({ kind: "rpc", name, args }),
});
