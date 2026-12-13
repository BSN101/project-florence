"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getAccessContext } from "@/server/auth/access-context";
import { createUserClient } from "@/server/db/user-client";

import { authorizedDestination, defaultWorkspaceDestination, safeDestination } from "./destinations";
import {
  recoveryIntentCookieName,
  recoveryIntentCookieOptions,
  verifyRecoveryIntent,
} from "./recovery-intent";
import { trustedRequestOrigin } from "./request-origin";
import {
  passwordResetRequestSchema,
  signInSchema,
  passwordRecoverySchema,
} from "./schemas";

export type SignInState = { error?: "invalid" | "credentials" | "service"; email?: string };

// Failures return the typed email (never the password) so the form can keep it.
export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const next = safeDestination(formData.get("next"));
  const email = String(formData.get("email") ?? "");
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "invalid", email };

  const client = await createUserClient();
  const { error } = await client.auth.signInWithPassword(parsed.data);
  if (error) return { error: "credentials", email };

  const access = await getAccessContext();
  if (access.status === "ready") {
    redirect(authorizedDestination(next, access.workspaces) ?? defaultWorkspaceDestination(access.workspaces));
  }
  if (access.status === "unavailable") redirect("/access-unavailable");
  return { error: "service", email };
}

export async function requestReset(formData: FormData) {
  const parsed = passwordResetRequestSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) redirect("/forgot-password?status=invalid");

  const origin = await trustedRequestOrigin();
  if (!origin) redirect("/forgot-password?status=error");
  const client = await createUserClient();
  const { error } = await client.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: new URL("/reset-password/callback", origin).toString(),
  });
  redirect(error ? "/forgot-password?status=error" : "/forgot-password?status=sent");
}

export async function completePasswordRecovery(formData: FormData) {
  const parsed = passwordRecoverySchema.safeParse({
    password: formData.get("password"),
    confirmation: formData.get("confirmation"),
  });
  if (!parsed.success) redirect("/reset-password?status=invalid");

  const client = await createUserClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user || user.is_anonymous) redirect("/reset-password?status=invalid-link");

  const cookieStore = await cookies();
  const recoveryIntent = cookieStore.get(recoveryIntentCookieName)?.value;
  if (!verifyRecoveryIntent(recoveryIntent, user.id)) redirect("/reset-password?status=invalid-link");

  const { error } = await client.auth.updateUser({ password: parsed.data.password });
  if (error) redirect("/reset-password?status=error");

  cookieStore.set(recoveryIntentCookieName, "", { ...recoveryIntentCookieOptions, maxAge: 0 });
  await client.auth.signOut();
  redirect("/sign-in?reset=success");
}

// Invoke only through SignOutForm (a POST Server Action); Next.js checks Origin against Host.
// No redirect here: the form reloads the page in full so no signed-in pages stay in memory.
export async function signOut() {
  const client = await createUserClient();
  await client.auth.signOut();
}
