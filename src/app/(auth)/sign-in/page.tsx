import { SignInScreen } from "@/features/auth/components/sign-in-screen";
import { safeDestination } from "@/features/auth/destinations";
import { redirectAuthenticatedUser } from "@/features/auth/redirects";

export const instant = false;

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string; invited?: string }> }) {
  const params = await searchParams;
  await redirectAuthenticatedUser();
  const notice = params.reset === "success" ? "Password updated. Sign in with your new password."
    : params.invited === "success" ? "Your account is ready. Sign in with your new password."
    : undefined;
  return <SignInScreen next={safeDestination(params.next)} notice={notice} />;
}
