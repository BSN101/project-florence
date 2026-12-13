import { SignInScreen } from "@/features/auth/components/sign-in-screen";
import { redirectAuthenticatedUser } from "@/features/auth/redirects";

export const instant = false;

export default async function Home() {
  await redirectAuthenticatedUser();
  return <SignInScreen />;
}
