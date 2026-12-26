"use server";
import { refresh } from "next/cache";
import { done, failed, type Result } from "@/lib/action";
import { sendInvite } from "@/lib/email";
import { appUrl } from "@/lib/env";
import { toAppError } from "@/lib/errors";
import { requireRestaurant } from "@/lib/session";
import { userClient } from "@/lib/supabase/server";
import { fieldErrors, id as idSchema, invite } from "@/lib/validators";

export async function inviteMember(input: unknown): Promise<Result<{ url: string; emailed: boolean }>> {
  const parsed = invite.safeParse(input);
  if (!parsed.success) return failed("راجع الحقول المعلّمة.", fieldErrors(parsed.error));
  const { restaurant } = await requireRestaurant("manager");
  const { email, role, branch_id } = parsed.data;
  const { data, error } = await (await userClient()).rpc("create_invitation", { p_restaurant: restaurant.id, p_email: email, p_role: role, p_branch: branch_id });
  if (error) return failed(toAppError(error));
  const url = `${appUrl()}/invite/${data}`;
  const emailed = await sendInvite({ to: email, restaurant: restaurant.name, role, url });
  refresh();
  return done({ url, emailed });
}

export async function revokeInvite(id: string): Promise<Result> {
  if (!idSchema.safeParse(id).success) return failed("معرّف غير صالح");
  const { error } = await (await userClient()).rpc("revoke_invitation", { p_id: id });
  if (error) return failed(toAppError(error));
  refresh();
  return done(undefined);
}

export async function updateMember(id: string, input: { role: string; branch_id: string | null; active: boolean }): Promise<Result> {
  const parsed = invite.omit({ email: true }).safeParse(input);
  if (!parsed.success || !idSchema.safeParse(id).success) return failed("بيانات غير صالحة");
  const { error } = await (await userClient()).rpc("update_member", { p_member: id, p_role: parsed.data.role, p_branch: parsed.data.branch_id, p_active: input.active === true });
  if (error) return failed(toAppError(error));
  refresh();
  return done(undefined);
}
