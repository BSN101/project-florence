import type { SafeDestination } from "../destinations";
import { AuthShell } from "./auth-shell";
import { SignInForm } from "./sign-in-form";

/** Shown at both `/` and `/sign-in`, which redirects, sign-out and emailed flows link to. */
export function SignInScreen({ next, notice }: { next?: SafeDestination | null; notice?: string }) {
  return (
    <AuthShell title="Sign in to Florence" description="Events, fees, conduct and clearance for the Faculty of Nursing.">
      <SignInForm next={next} notice={notice} />
      <p className="mt-6 border-t border-border pt-5 text-muted-foreground">
        <strong className="font-medium text-foreground">New here?</strong> Open the link in your invitation email to set your password. Can’t find it, or it expired? Ask your Faculty or Council administrator.
      </p>
    </AuthShell>
  );
}
