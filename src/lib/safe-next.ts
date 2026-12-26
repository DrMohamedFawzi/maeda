/** يمنع التحويل المفتوح: مسار داخلي فقط، لا "//evil.com" ولا "/\evil.com". */
export function safeNext(next: unknown, fallback = "/dashboard"): string {
  if (typeof next !== "string" || !/^\/(?![/\\])/.test(next) || /[\s\\]/.test(next)) return fallback;
  return next;
}
