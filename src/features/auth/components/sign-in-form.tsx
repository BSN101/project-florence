"use client";

import Link from "next/link";
import { useActionState } from "react";

import { signIn, type SignInState } from "../actions";
import type { SafeDestination } from "../destinations";
import { fieldClass } from "./auth-shell";
import { PasswordField } from "./password-field";
import { SubmitButton } from "./submit-button";

const errors: Record<NonNullable<SignInState["error"]>, string> = {
  invalid: "Enter a valid email address and password.",
  credentials: "We couldn't sign you in with those credentials.",
  service: "We couldn't check your access right now. Please try again later.",
};

export function SignInForm({ next, notice }: { next?: SafeDestination | null; notice?: string }) {
  const [state, formAction] = useActionState(signIn, {});
  return (
    <>
      {state.error
        ? <p role="alert" className="mb-5 rounded-lg bg-error-surface p-3 text-foreground">{errors[state.error]}</p>
        : notice && <p role="status" className="mb-5 rounded-lg bg-success p-3">{notice}</p>}
      <form action={formAction} className="flex flex-col gap-5">
        {next && <input type="hidden" name="next" value={next} />}
        <label className="flex flex-col gap-2 font-medium">Email address
          <input className={fieldClass} type="email" name="email" autoComplete="email" defaultValue={state.email} required maxLength={254} />
        </label>
        <PasswordField label="Password" name="password" autoComplete="current-password" required />
        <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
      </form>
      <Link className="mt-3 inline-flex min-h-11 items-center font-medium text-primary underline" href="/forgot-password">Forgot your password?</Link>
    </>
  );
}
