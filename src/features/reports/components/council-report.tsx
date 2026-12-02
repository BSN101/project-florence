"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Download, FileText, Search, Users, X } from "lucide-react";

import { LinkPendingIndicator } from "@/components/layout/link-pending-indicator";
import { RefreshButton } from "@/components/layout/refresh-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Stat } from "@/components/ui/stat";
import { TableEmpty, TableFrame, usePagedRows } from "@/features/discipline/components/table-controls";
import { formatPhp } from "@/features/finance/calculations";
import { formatManilaDate } from "@/lib/manila-date";
import { cn } from "@/lib/utils";

import type { CouncilReportData } from "../contracts";

const money = (n: number) => (n > 0 ? formatPhp(n) : "—");

/** Council semester or academic-year report (FL-046). */
export function CouncilReport({
  report,
  semesterHref,
  yearHref,
  csvHref,
  pdfHref,
}: {
  report: CouncilReportData;
  semesterHref: string;
  yearHref: string;
  csvHref: string;
  pdfHref: string;
}) {
  const searchId = useId();
  const [search, setSearch] = useState("");
  const f = report.finances;
  const d = report.discipline;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return report.students;
    return report.students.filter(
      (s) => s.name.toLowerCase().includes(q) || (s.universityId ?? "").toLowerCase().includes(q)
    );
  }, [report.students, search]);
  const { pageRows, pager } = usePagedRows(filtered, search);

  const filters = (
    <div className="relative w-full sm:max-w-xs">
      <label htmlFor={searchId} className="sr-only">Search students</label>
      <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        id={searchId}
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setSearch("");
        }}
        placeholder="Search by student number or name..."
        className="pl-8 pr-8 text-sm"
      />
      {search && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => setSearch("")}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );

  return (
    <div className="flex w-full flex-col gap-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Report period"
          className="inline-flex w-fit items-center gap-1 rounded-lg border border-border bg-background p-1"
        >
          {(
            [
              ["semester", "Semester", semesterHref],
              ["year", "Academic year", yearHref],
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

      <div className="flex flex-col gap-1">
        <h2 className="section-title">{report.periodLabel}</h2>
        <p className="text-xs text-muted-foreground tabular-nums">
          {report.coveredTerms
            .map((t) => `${t.term} (${formatManilaDate(t.startsOn)} – ${formatManilaDate(t.endsOn)})`)
            .join(" · ")}
        </p>
        <p className="text-xs text-muted-foreground">
          Fees and fines issued in these terms, Council-generated demerits and Council-endorsed merits.
          Faculty and External CI entries are not included.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h3 className="section-title">Fees and fines</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Issued"
            value={formatPhp(f.totalGrossObligationsAmount)}
            detail={`Fees ${formatPhp(f.feesAmount)} · Fines ${formatPhp(f.finesAmount)} · Waived ${formatPhp(f.totalWaivedAmount)}`}
          />
          <Stat label="Settled" value={formatPhp(f.totalSettledAmount)} detail="Verified, not refunded" />
          <Stat
            label="Outstanding"
            value={formatPhp(f.totalOutstandingPayable)}
            detail={`Under review ${formatPhp(f.totalPendingVerificationAmount)}`}
          />
          <Stat
            label="Net received"
            value={formatPhp(f.totalNetReceivedAmount)}
            detail={`Received ${formatPhp(f.totalGrossReceivedAmount)} · Refunded ${formatPhp(f.totalRefundedAmount)}`}
          />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="section-title">Council conduct records</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Stat
            label="Council demerits"
            value={`${d.demeritsRecorded} ${d.demeritsRecorded === 1 ? "day" : "days"}`}
            detail={`Active: ${d.officeDemeritsActive} Office, ${d.rleDemeritsActive} RLE · ${d.demeritsWaived} waived`}
          />
          <Stat
            label="Council-endorsed merits"
            value={`${d.meritsAwarded} ${d.meritsAwarded === 1 ? "day" : "days"}`}
            detail="Awarded from approved endorsements"
          />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="section-title">Students</h3>
        <TableFrame pager={pager} filters={filters}>
          {filtered.length === 0 ? (
            <TableEmpty
              icon={Users}
              filtered={search.trim() !== ""}
              title="No students in this period"
              text="Students enrolled in the covered terms will appear here."
            />
          ) : (
            <>
              {/* Phones: one card per student instead of a sideways-scrolling table. */}
              <ul className="divide-y divide-border sm:hidden">
                {pageRows.map((s) => (
                  <li key={s.id} className="space-y-1 px-4 py-3">
                    <p className="font-medium text-foreground">{s.name}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {s.universityId ?? "—"}
                      {s.yearLevel !== null && ` · Year ${s.yearLevel}`}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Issued {formatPhp(s.finances.totalGrossObligationsAmount)} · Outstanding{" "}
                      {formatPhp(s.finances.totalOutstandingPayable)} · Net received{" "}
                      {formatPhp(s.finances.totalNetReceivedAmount)}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Demerits {s.discipline.officeDemeritsActive} Office, {s.discipline.rleDemeritsActive} RLE active ·{" "}
                      {s.discipline.demeritsWaived} waived · Merits {s.discipline.meritsAwarded}
                    </p>
                  </li>
                ))}
              </ul>

              <div className="hidden sm:block">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 z-10 border-b border-border bg-muted text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-4 py-3">Student Number</th>
                      <th scope="col" className="px-4 py-3">Name</th>
                      <th scope="col" className="px-4 py-3">Year</th>
                      <th scope="col" className="px-4 py-3 text-right">Issued</th>
                      <th scope="col" className="px-4 py-3 text-right">Settled</th>
                      <th scope="col" className="px-4 py-3 text-right">Outstanding</th>
                      <th scope="col" className="px-4 py-3 text-right">Net Received</th>
                      <th scope="col" className="px-4 py-3 text-right">Active Demerits</th>
                      <th scope="col" className="px-4 py-3 text-right">Merits</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {pageRows.map((s) => (
                      <tr key={s.id} className="hover:bg-muted/40">
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-medium tabular-nums text-foreground">
                          {s.universityId ?? "—"}
                        </td>
                        <td className="px-4 py-3 font-medium text-foreground">{s.name}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                          {s.yearLevel === null ? "—" : `Year ${s.yearLevel}`}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums">{money(s.finances.totalGrossObligationsAmount)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums">{money(s.finances.totalSettledAmount)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums">{money(s.finances.totalOutstandingPayable)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums">{money(s.finances.totalNetReceivedAmount)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums">
                          {s.discipline.officeDemeritsActive + s.discipline.rleDemeritsActive > 0
                            ? `${s.discipline.officeDemeritsActive} Office · ${s.discipline.rleDemeritsActive} RLE`
                            : "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums">
                          {s.discipline.meritsAwarded || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </TableFrame>
      </section>
    </div>
  );
}
