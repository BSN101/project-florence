import type { ReactNode } from "react";

const covers = [
  "Council events and attendance",
  "Fees, fines and payments",
  "Merits, demerits and service",
  "Council, Academic and RLE clearance",
];

/** The frame for the landing page and every signed-out page. */
export function AuthShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <main className="flex w-full flex-1 flex-col overflow-hidden bg-secondary text-secondary-foreground">
      <div className="mx-auto grid w-full max-w-5xl flex-1 content-start gap-8 px-4 pt-6 sm:px-6 sm:pt-12 lg:grid-cols-[1fr_28rem] lg:content-center lg:items-center lg:gap-16 lg:px-10">
        <div className="mx-auto w-full max-w-md lg:mx-0">
          <p className="section-title text-balance lg:text-[2.5rem] lg:leading-12 lg:tracking-[-0.02em]">Student records for the Faculty of Nursing</p>
          <ul className="mt-6 hidden divide-y divide-secondary-foreground/30 border-t border-secondary-foreground/30 lg:block">
            {covers.map((item) => <li key={item} className="py-3">{item}</li>)}
          </ul>
        </div>
        <div className="mx-auto w-full max-w-md rounded-2xl bg-background px-4 py-6 text-foreground sm:p-8">
          <h1 className="page-title">{title}</h1>
          <p className="mt-2 text-balance text-muted-foreground">{description}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
      {/* Decorative: cropped by the bottom edge and sized to span the window. */}
      <p aria-hidden="true" className="mt-12 h-[0.62em] select-none whitespace-nowrap text-center font-heading text-[24vw] font-semibold leading-[0.74] tracking-[-0.055em]">Florence</p>
    </main>
  );
}

export const fieldClass = "min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
export const buttonClass = "inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-2 font-medium text-primary-foreground hover:opacity-90";
