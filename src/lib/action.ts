import type { AppError } from "./errors";

export type Result<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fields?: Record<string, string> };

export const done = <T,>(data: T): Result<T> => ({ ok: true, data });
export const failed = (error: AppError | string, fields?: Record<string, string>): { ok: false; error: string; fields?: Record<string, string> } =>
  ({ ok: false, error: typeof error === "string" ? error : error.message, fields });
