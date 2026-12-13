import { redirect } from "next/navigation";

import { AuthShell, buttonClass } from "@/features/auth/components/auth-shell";
import { SignOutForm } from "@/features/auth/components/sign-out-form";
import { getAccessContext } from "@/server/auth/access-context";

export const instant = false;

export default async function AccessUnavailablePage() {
  const access = await getAccessContext();
  if (access.status === "unauthenticated") redirect("/sign-in");
  if (access.status === "ready") redirect(`/${access.workspaces[0]}`);
  if (access.status === "error") throw new Error("Unable to verify Florence access. Try again later.");
  return (
    <AuthShell title="Access unavailable" description="Your signed-in account has no active Florence profile or permitted workspace. Contact an administrator if you believe this is a mistake.">
      <SignOutForm><button className={`${buttonClass} w-full`} type="submit">Sign out</button></SignOutForm>
    </AuthShell>
  );
}
