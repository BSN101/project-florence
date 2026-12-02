import { connection } from "next/server";

import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { isAuthorizedCouncilFinancialViewer } from "@/features/finance/contracts";
import { CouncilReport } from "@/features/reports/components/council-report";
import { getCouncilReport } from "@/features/reports/queries";
import { resolveSelectedSemester } from "@/features/semesters/schemas";
import { getAccessContext } from "@/server/auth/access-context";
import { AccessDeniedError } from "@/server/auth/require-workspace";

export const instant = false;

export default async function CouncilReportsPage({ searchParams }: {
  searchParams: Promise<{ semester?: string | string[]; scope?: string | string[] }>;
}) {
  await connection();
  const { semester, scope } = await searchParams;
  const access = await getAccessContext();
  const shell = (children?: React.ReactNode) => (
    <WorkspaceShell workspace="council" destination="reports" semester={semester}>
      {children}
    </WorkspaceShell>
  );

  if (access.status !== "ready" || !access.workspaces.includes("council")) return shell();

  if (!isAuthorizedCouncilFinancialViewer(access.councilRole)) {
    return shell(
      <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-5 text-sm text-amber-900">
        <div className="font-semibold">Officer Access Required</div>
        <p className="mt-1 text-xs">Only Council Executive and Operations officers can view Council reports.</p>
      </div>
    );
  }

  // Malformed or unknown `?semester=` is handled by WorkspaceShell's 404 gate.
  const selected = resolveSelectedSemester(access.semesters, semester);
  if (!selected) {
    return shell(
      selected === undefined ? (
        <p className="text-sm text-muted-foreground">No semester is available yet.</p>
      ) : undefined
    );
  }

  const yearScope = scope === "year";
  let report: Awaited<ReturnType<typeof getCouncilReport>> = null;
  let failed = false;
  try {
    report = await getCouncilReport(
      yearScope
        ? { scope: "year", academicYearStart: selected.academic_year_start }
        : { scope: "semester", semesterId: selected.id }
    );
  } catch (error) {
    if (error instanceof AccessDeniedError) throw error;
    failed = true;
  }

  if (failed || !report) {
    return shell(
      <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
        <div className="font-semibold">Unable to load the report</div>
        <p className="mt-1 text-xs">Refresh the page to try again.</p>
      </div>
    );
  }

  const path = "/council/reports";
  const semesterQuery = `semester=${encodeURIComponent(selected.id)}`;
  const downloadQuery = yearScope
    ? `scope=year&year=${selected.academic_year_start}`
    : `scope=semester&${semesterQuery}`;

  return shell(
    <CouncilReport
      report={report}
      semesterHref={`${path}?${semesterQuery}`}
      yearHref={`${path}?${semesterQuery}&scope=year`}
      csvHref={`${path}/report.csv?${downloadQuery}`}
      pdfHref={`${path}/report.pdf?${downloadQuery}`}
    />
  );
}
