"use client";

import Link from "next/link";
import { ArrowLeft, Download, FileText } from "lucide-react";

import { LinkPendingIndicator } from "@/components/layout/link-pending-indicator";
import { RefreshButton } from "@/components/layout/refresh-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Stat } from "@/components/ui/stat";
import { formatManilaDate, formatManilaDateTime } from "@/lib/manila-date";
import { cn } from "@/lib/utils";

import type { StudentDisciplinaryReportData } from "../report-contracts";
import { StudentDisciplinaryReportTables } from "./student-disciplinary-report-tables";

const formatDays = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

function buildReportViewHref(scope: "semester" | "year", semesterQueryParam?: string): string {
  const params = new URLSearchParams({ report: scope });
  if (semesterQueryParam) params.set("semester", semesterQueryParam);
  return `/student/merits-demerits-and-services?${params.toString()}`;
}

function BalanceStatus({ balance }: { balance: number }) {
  return (
    <span className={cn("text-xs font-medium", balance > 0 ? "text-destructive" : "text-success-foreground")}>
      {balance > 0 ? "Sanction pending" : "Clear"}
    </span>
  );
}

/** The student's own disciplinary report (FL-045), laid out like the Council report (FL-046). */
export function StudentDisciplinaryReport({
  report,
  backHref,
  csvHref,
  pdfHref,
  semesterQueryParam,
}: {
  report: StudentDisciplinaryReportData;
  backHref: string;
  csvHref: string;
  pdfHref: string;
  semesterQueryParam?: string;
}) {
  const { office, rle, merits } = report.cumulativeSummary;
  const p = report.periodSummary;
  const yearScope = report.scope === "year";
  const enrollment = report.coveredTerms
    .filter((t) => t.yearLevel !== null && t.academicStatus !== null)
    .map(
      (t) =>
        `${yearScope ? `${t.term}: ` : ""}Year ${t.yearLevel}, ${t.academicStatus === "irregular" ? "Irregular" : "Regular"}`
    )
    .join("; ");
  const standingDetail = (b: typeof office) =>
    `${b.activeDemerits} active · ${b.waivedDemerits} waived · ${b.appliedMerits} merits applied · ${b.activeServiceCredits} duty credits` +
    (b.revokedServiceCredits > 0 ? ` (${b.revokedServiceCredits} revoked)` : "");

  return (
    <div className="flex w-full flex-col gap-8">
      <div className="flex flex-col gap-4">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href={backHref} />}
          className="w-fit gap-2 text-xs max-sm:min-h-11 pointer-coarse:min-h-11"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to conduct ledger
        </Button>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label="Report period"
            className="inline-flex w-fit items-center gap-1 rounded-lg border border-border bg-background p-1"
          >
            {(
              [
                ["semester", "Semester", buildReportViewHref("semester", semesterQueryParam)],
                ["year", "Academic year", buildReportViewHref("year", semesterQueryParam)],
              ] as const
            ).map(([scope, label, href]) => (
              <Button
                key={scope}
                variant={report.scope === scope ? "secondary" : "ghost"}
                size="sm"
                nativeButton={false}
                render={<Link href={href} aria-current={report.scope === scope ? "page" : undefined} />}
                className="gap-2 text-xs max-sm:min-h-11 pointer-coarse:min-h-11"
              >
                {label}
                <LinkPendingIndicator />
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <RefreshButton renderedAt={report.generatedAt} />
            <a
              href={csvHref}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2 text-xs max-sm:min-h-11 pointer-coarse:min-h-11")}
            >
              <Download className="size-4" aria-hidden="true" />
              Download CSV
            </a>
            <a
              href={pdfHref}
              className={cn(buttonVariants({ size: "sm" }), "gap-2 text-xs max-sm:min-h-11 pointer-coarse:min-h-11")}
            >
              <FileText className="size-4" aria-hidden="true" />
              Download PDF
            </a>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <h2 className="section-title">{report.periodLabel}</h2>
        <p className="text-xs text-foreground tabular-nums">
          <span className="font-medium">{report.student.fullName}</span>
          {report.student.universityId && ` · ${report.student.universityId}`}
          {enrollment && ` · ${enrollment}`}
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {report.coveredTerms
            .map((t) => `${t.term} (${formatManilaDate(t.startsOn)} – ${formatManilaDate(t.endsOn)})`)
            .join(" · ")}
        </p>
        <p className="text-xs text-muted-foreground tabular-nums" suppressHydrationWarning>
          Generated {formatManilaDateTime(report.generatedAt)} (Asia/Manila). Informational record only, not an official
          certified document.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h3 className="section-title">Current standing</h3>
          <span className="text-xs text-muted-foreground tabular-nums">
            All semesters, as of {formatManilaDate(report.asOfDateManila)}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Stat
            label="Office duty balance"
            value={formatDays(Math.max(0, office.balance))}
            aside={<BalanceStatus balance={office.balance} />}
            detail={standingDetail(office)}
          />
          <Stat
            label="Clinical (RLE) duty balance"
            value={formatDays(Math.max(0, rle.balance))}
            aside={<BalanceStatus balance={rle.balance} />}
            detail={standingDetail(rle)}
          />
          <Stat
            label="Available merits"
            value={formatDays(merits.available)}
            aside={<span className="text-xs text-muted-foreground">1-yr validity</span>}
            detail={`${merits.totalAwarded} awarded · ${merits.totalApplied} applied · ${merits.expired} expired`}
          />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="section-title">This period</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Stat
            label="Demerits recorded"
            value={formatDays(p.demeritsRecorded)}
            detail={`Active: ${p.officeDemeritsActive} Office, ${p.rleDemeritsActive} RLE · ${p.demeritsWaived} waived`}
          />
          <Stat
            label="Merits awarded"
            value={formatDays(p.meritsAwarded)}
            detail={`${p.meritsAvailable} available · ${p.meritsApplied} applied · ${p.meritsExpired} expired`}
          />
          <Stat
            label="Service credits earned"
            value={formatDays(p.serviceCreditsEarned)}
            detail={`${p.serviceCreditsActive} active · ${p.serviceCreditsRevoked} revoked`}
          />
        </div>
      </section>

      <StudentDisciplinaryReportTables
        demerits={report.demerits}
        merits={report.merits}
        serviceCredits={report.serviceCredits}
        showTermColumn={yearScope}
      />
    </div>
  );
}
