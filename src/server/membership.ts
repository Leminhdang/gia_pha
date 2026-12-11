import { cookies } from "next/headers";
import type { database } from "@/lib/supabase/server";
import { familyHome } from "@/server/family-config";

type DB = Awaited<ReturnType<typeof database>>;
export const inviteCookie = "cn-invite";
export type InvitePreview = {
  tree_name: string;
  role: string;
  email: string | null;
};

/** Reads a token from a raw token, a /join link or a message that contains one. */
export function inviteToken(input: unknown): string | null {
  const match = String(input ?? "").match(/(?:^|[^a-f0-9])([a-f0-9]{64})(?![a-f0-9])/i);
  return match ? match[1].toLowerCase() : null;
}

export async function invitePreview(db: DB, token: string) {
  const { data, error } = await db.rpc("invite_preview", { token });
  if (error) return null;
  return ((data ?? []) as InvitePreview[])[0] ?? null;
}

export async function rememberInvite(token: string) {
  (await cookies()).set(inviteCookie, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
}

/**
 * Runs once a session exists: accepts the invitation carried through sign-up
 * (form field, cookie or account metadata). Returns where to send the person.
 */
export async function joinFamily(db: DB, carried?: unknown) {
  const jar = await cookies();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return "/login";
  const stored = inviteToken(user.user_metadata?.invite_token);
  const token =
    inviteToken(carried) ?? inviteToken(jar.get(inviteCookie)?.value) ?? stored;
  let tree: string | null = null;
  let retry = false;
  if (token) {
    const { data, error } = await db.rpc("accept_invite", { token });
    if (error) retry = true;
    else tree = data;
  }
  jar.delete(inviteCookie);
  if (stored) await db.auth.updateUser({ data: { invite_token: null } });
  if (tree)
    jar.set("cn-tree", tree, { httpOnly: true, sameSite: "lax", path: "/" });
  return retry && token && !tree ? "/join?token=" + token : familyHome;
}
