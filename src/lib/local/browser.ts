import { queries } from "./builder";
import type { Reply } from "./protocol";

async function post(url: string, init: RequestInit): Promise<Reply> {
  const response = await fetch(url, { method: "POST", ...init });
  return (await response.json()) as Reply;
}

const channel = { on: () => channel, subscribe: () => channel };

export const localBrowserClient = () => ({
  ...queries((q) => post("/api/local/query", { headers: { "Content-Type": "application/json" }, body: JSON.stringify(q) })),
  storage: { from: () => ({ upload: (path: string, file: Blob) => post(`/api/local/upload?path=${encodeURIComponent(path)}`, { body: file }) }) },
  // لا بث فوري في الوضع المحلي؛ التحديث الدوري أسرع بدلًا منه
  realtime: { setAuth: async () => undefined },
  channel: () => channel,
  removeChannel: async () => undefined,
});
