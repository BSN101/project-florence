"use client";

import type { ReactNode } from "react";
import { Award, CalendarCheck, ShieldAlert, type LucideIcon } from "lucide-react";

import { formatManilaDate, formatManilaDateTime } from "@/lib/manila-date";

import type {
  StudentDisciplinaryReportDemeritRow,
  StudentDisciplinaryReportMeritRow,
  StudentDisciplinaryReportServiceCreditRow,
} from "../report-contracts";
import {
  BucketBadge,
  DemeritStatusBadge,
  MeritStatusBadge,
  ServiceCreditBadge,
} from "./disciplinary-badges";
import { TableEmpty, TableFrame, usePagedRows } from "./table-controls";

const TH = "px-4 py-3";

function formatMeritSourceText(source: "direct" | "endorsement" | "external_ci"): string {
  if (source === "endorsement") return "Council endorsement";
  if (source === "external_ci") return "External CI";
  return "Direct award";
}

function demeritUnitLabel(demerit: StudentDisciplinaryReportDemeritRow): string | null {
  if (demerit.source === "council") {
    return `Council ${demerit.consequence_outcome ?? "consequence"} (unit #${demerit.source_unit_index ?? demerit.incident_unit_index})`;
  }
  return demerit.group_unit_count > 1 ? `Unit ${demerit.incident_unit_index} of ${demerit.group_unit_count}` : null;
}

function Note({ label, reason, footer }: { label: string; reason: string | null; footer: ReactNode }) {
  return (
    <div className="mt-1 rounded-lg border border-border/60 bg-muted/50 p-2 text-[11px] text-muted-foreground">
      {reason && (
        <p className="whitespace-normal break-words">
          <span className="font-medium text-foreground">{label}</span> {reason}
        </p>
      )}
      {footer && <p className={reason ? "mt-1 tabular-nums" : "tabular-nums"}>{footer}</p>}
    </div>
  );
}

function WaiverNote({ demerit }: { demerit: StudentDisciplinaryReportDemeritRow }) {
  if (demerit.status !== "waived" || (!demerit.waiver_reason && !demerit.waived_at)) return null;
  return (
    <Note
      label="Waiver reason:"
      reason={demerit.waiver_reason}
      footer={
        demerit.waived_at && (
          <>
            {demerit.waived_by_label ? `Waived by ${demerit.waived_by_label} · ` : "Waived "}
            <span suppressHydrationWarning>{formatManilaDateTime(demerit.waived_at)}</span>
          </>
        )
      }
    />
  );
}

function RevocationNote({ credit }: { credit: StudentDisciplinaryReportServiceCreditRow }) {
  if (credit.status !== "revoked" || (!credit.revocation_reason && !credit.revoked_at)) return null;
  return (
    <Note
      label="Revocation note:"
      reason={credit.revocation_reason}
      footer={credit.revoked_at && <span suppressHydrationWarning>Revoked {formatManilaDateTime(credit.revoked_at)}</span>}
    />
  );
}

/** One report listing: section title, then a paged table (cards on phones), as in the Council report. */
function ReportListing<T extends { id: string }>({
  title,
  count,
  rows,
  icon,
  empty,
  head,
  row,
  card,
}: {
  title: string;
  count: string;
  rows: readonly T[];
  icon: LucideIcon;
  empty: string;
  head: ReactNode;
  row: (item: T) => ReactNode;
  card: (item: T) => ReactNode;
}) {
  const { pageRows, pager } = usePagedRows([...rows], "");
  return (
    <section className="flex w-full flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="section-title">{title}</h3>
        <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
      </div>
      <TableFrame pager={pager}>
        {rows.length === 0 ? (
          <TableEmpty icon={icon} filtered={false} title={empty} text="Records from the selected period appear here." />
        ) : (
          <>
            {/* Phones: one card per record instead of a sideways-scrolling table. */}
            <ul className="divide-y divide-border sm:hidden">
              {pageRows.map((item) => (
                <li key={item.id} className="flex flex-col gap-1 px-4 py-3 text-xs">{card(item)}</li>
              ))}
            </ul>
            <div className="hidden sm:block">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 border-b border-border bg-muted text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>{head}</tr>
                </thead>
                <tbody className="divide-y divide-border">{pageRows.map(row)}</tbody>
              </table>
            </div>
          </>
        )}
      </TableFrame>
    </section>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function StudentDisciplinaryReportTables({
  demerits,
  merits,
  serviceCredits,
  showTermColumn,
}: {
  demerits: readonly StudentDisciplinaryReportDemeritRow[];
  merits: readonly StudentDisciplinaryReportMeritRow[];
  serviceCredits: readonly StudentDisciplinaryReportServiceCreditRow[];
  showTermColumn: boolean;
}) {
  const term = (label: string) =>
    showTermColumn && <td className="whitespace-nowrap px-4 py-3 text-muted-foreground tabular-nums">{label}</td>;
  const termHead = showTermColumn && <th scope="col" className={TH}>Term</th>;
  const cardTerm = (label: string) => (showTermColumn ? `${label} · ` : "");

  return (
    <div className="flex w-full flex-col gap-8">
      <ReportListing
        title="Demerits in period"
        count={plural(demerits.length, "record", "records")}
        rows={demerits}
        icon={ShieldAlert}
        empty="No demerit records in this period"
        head={
          <>
            {termHead}
            <th scope="col" className={TH}>Incident Date</th>
            <th scope="col" className={TH}>Bucket</th>
            <th scope="col" className={TH}>Misconduct &amp; Details</th>
            <th scope="col" className={TH}>Status</th>
            <th scope="col" className={TH}>Issuer / Source</th>
          </>
        }
        row={(d) => {
          const unit = demeritUnitLabel(d);
          return (
            <tr key={d.id}>
              {term(d.term_label)}
              <td className="whitespace-nowrap px-4 py-3 text-muted-foreground tabular-nums">{formatManilaDate(d.incident_on)}</td>
              <td className="whitespace-nowrap px-4 py-3"><BucketBadge bucket={d.bucket} className="font-medium" /></td>
              <td className="px-4 py-3">
                <div className="flex max-w-md flex-col gap-1">
                  {d.misconduct_label && (
                    <span className="whitespace-normal break-words font-medium text-foreground">{d.misconduct_label}</span>
                  )}
                  <span className="whitespace-normal break-words text-muted-foreground">{d.description}</span>
                  {unit && <span className="text-[11px] text-muted-foreground tabular-nums">{unit}</span>}
                  <WaiverNote demerit={d} />
                </div>
              </td>
              <td className="whitespace-nowrap px-4 py-3"><DemeritStatusBadge waived={d.status === "waived"} className="font-medium" /></td>
              <td className="whitespace-normal break-words px-4 py-3 text-muted-foreground">{d.issuer_label}</td>
            </tr>
          );
        }}
        card={(d) => {
          const unit = demeritUnitLabel(d);
          return (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground tabular-nums">{cardTerm(d.term_label)}{formatManilaDate(d.incident_on)}</span>
                <span className="flex gap-1">
                  <BucketBadge bucket={d.bucket} className="font-medium" />
                  <DemeritStatusBadge waived={d.status === "waived"} className="font-medium" />
                </span>
              </div>
              {d.misconduct_label && <p className="break-words font-medium text-foreground">{d.misconduct_label}</p>}
              <p className="break-words text-muted-foreground">{d.description}</p>
              <p className="text-muted-foreground tabular-nums">{[unit, d.issuer_label].filter(Boolean).join(" · ")}</p>
              <WaiverNote demerit={d} />
            </>
          );
        }}
      />

      <ReportListing
        title="Merits in period"
        count={plural(merits.length, "award", "awards")}
        rows={merits}
        icon={Award}
        empty="No merit awards in this period"
        head={
          <>
            {termHead}
            <th scope="col" className={TH}>Award Date</th>
            <th scope="col" className={TH}>Description</th>
            <th scope="col" className={TH}>Valid Until</th>
            <th scope="col" className={TH}>Status</th>
            <th scope="col" className={TH}>Awarded By / Source</th>
          </>
        }
        row={(m) => (
          <tr key={m.id}>
            {term(m.term_label)}
            <td className="whitespace-nowrap px-4 py-3 text-muted-foreground tabular-nums">{formatManilaDate(m.awarded_on)}</td>
            <td className="px-4 py-3">
              <div className="flex max-w-md flex-col gap-1">
                <span className="whitespace-normal break-words font-medium text-foreground">{m.description}</span>
                <span className="text-[11px] text-muted-foreground">{formatMeritSourceText(m.source)}</span>
              </div>
            </td>
            <td className="whitespace-nowrap px-4 py-3 text-muted-foreground tabular-nums">{formatManilaDate(m.expires_on)}</td>
            <td className="px-4 py-3">
              <div className="flex flex-col gap-1">
                <MeritStatusBadge
                  isApplied={m.status === "applied"}
                  isExpired={m.status === "expired"}
                  appliedBucket={m.applied_bucket}
                  className="w-fit font-medium"
                />
                {m.status === "applied" && m.applied_at && (
                  <span className="text-[11px] text-muted-foreground tabular-nums" suppressHydrationWarning>
                    Applied {formatManilaDateTime(m.applied_at)}
                  </span>
                )}
              </div>
            </td>
            <td className="whitespace-normal break-words px-4 py-3 text-muted-foreground">{m.awarder_label}</td>
          </tr>
        )}
        card={(m) => (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground tabular-nums">{cardTerm(m.term_label)}{formatManilaDate(m.awarded_on)}</span>
              <MeritStatusBadge
                isApplied={m.status === "applied"}
                isExpired={m.status === "expired"}
                appliedBucket={m.applied_bucket}
                className="w-fit font-medium"
              />
            </div>
            <p className="break-words font-medium text-foreground">{m.description}</p>
            <p className="text-muted-foreground tabular-nums">
              {formatMeritSourceText(m.source)} · {m.awarder_label} · Valid until {formatManilaDate(m.expires_on)}
            </p>
          </>
        )}
      />

      <ReportListing
        title="Service credits in period"
        count={plural(serviceCredits.length, "credit", "credits")}
        rows={serviceCredits}
        icon={CalendarCheck}
        empty="No service duty credits in this period"
        head={
          <>
            {termHead}
            <th scope="col" className={TH}>Issued Date</th>
            <th scope="col" className={TH}>Bucket</th>
            <th scope="col" className={TH}>Status &amp; Details</th>
            <th scope="col" className={TH}>Supervisor / Issuer</th>
          </>
        }
        row={(c) => (
          <tr key={c.id}>
            {term(c.term_label)}
            <td className="whitespace-nowrap px-4 py-3 text-muted-foreground tabular-nums" suppressHydrationWarning>
              {formatManilaDateTime(c.issued_at)}
            </td>
            <td className="whitespace-nowrap px-4 py-3"><BucketBadge bucket={c.bucket} className="font-medium" /></td>
            <td className="px-4 py-3">
              <div className="flex max-w-md flex-col gap-1">
                <ServiceCreditBadge revoked={c.status === "revoked"} className="w-fit font-medium" />
                <RevocationNote credit={c} />
              </div>
            </td>
            <td className="whitespace-normal break-words px-4 py-3 text-muted-foreground">{c.supervisor_label}</td>
          </tr>
        )}
        card={(c) => (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground tabular-nums" suppressHydrationWarning>
                {cardTerm(c.term_label)}{formatManilaDateTime(c.issued_at)}
              </span>
              <span className="flex gap-1">
                <BucketBadge bucket={c.bucket} className="font-medium" />
                <ServiceCreditBadge revoked={c.status === "revoked"} className="w-fit font-medium" />
              </span>
            </div>
            <p className="text-muted-foreground">{c.supervisor_label}</p>
            <RevocationNote credit={c} />
          </>
        )}
      />
    </div>
  );
}
