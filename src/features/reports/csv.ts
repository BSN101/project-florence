import { escapeCsvCell } from "@/features/discipline/report-csv";

import type { CouncilReportData, CouncilReportStudentRow } from "./contracts";

const HEADERS = [
  "Student Number",
  "Name",
  "Year",
  "Fees Issued",
  "Fines Issued",
  "Waived",
  "Settled",
  "Under Review",
  "Outstanding",
  "Gross Received",
  "Refunded",
  "Net Received",
  "Council Demerits",
  "Active Office",
  "Active RLE",
  "Waived Demerits",
  "Council-Endorsed Merits",
];

// Plain two-decimal amounts so spreadsheets read them as numbers.
const amount = (value: number) => value.toFixed(2);

function figures({ finances: f, discipline: d }: Pick<CouncilReportStudentRow, "finances" | "discipline">) {
  return [
    amount(f.feesAmount),
    amount(f.finesAmount),
    amount(f.totalWaivedAmount),
    amount(f.totalSettledAmount),
    amount(f.totalPendingVerificationAmount),
    amount(f.totalOutstandingPayable),
    amount(f.totalGrossReceivedAmount),
    amount(f.totalRefundedAmount),
    amount(f.totalNetReceivedAmount),
    d.demeritsRecorded,
    d.officeDemeritsActive,
    d.rleDemeritsActive,
    d.demeritsWaived,
    d.meritsAwarded,
  ];
}

/** Excel-compatible UTF-8 BOM CSV with CRLF endings and formula-injection protection (FL-046). */
export function serializeCouncilReportCsv(
  report: CouncilReportData,
  format: {
    formatDate: (value: string | null | undefined) => string;
    formatDateTime: (value: string | null | undefined) => string;
  }
): string {
  const rows: (string | number | null)[][] = [
    ["Council Report"],
    ["Period", report.periodLabel],
    [
      "Covered Terms",
      report.coveredTerms
        .map((t) => `${t.term} (${format.formatDate(t.startsOn)} – ${format.formatDate(t.endsOn)})`)
        .join("; "),
    ],
    ["Generated (Asia/Manila)", format.formatDateTime(report.generatedAt)],
    ["Scope", "Fees and fines issued in the covered terms; Council-generated demerits and Council-endorsed merits only. Amounts in PHP."],
    [],
    HEADERS,
    ...report.students.map((s) => [s.universityId, s.name, s.yearLevel, ...figures(s)]),
    ["Total", `${report.students.length} students`, null, ...figures(report)],
  ];
  return `﻿${rows.map((cells) => cells.map(escapeCsvCell).join(",")).join("\r\n")}\r\n`;
}
