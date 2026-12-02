import "server-only";

import { Document, Page, View, renderToBuffer } from "@react-pdf/renderer";

import { formatManilaDate } from "@/lib/manila-date";
import { createReportPdfKit, type ReportColumn } from "@/server/pdf/report-kit";

import type { CouncilReportData, CouncilReportStudentRow } from "./contracts";

// A4 landscape, 10 pt with 8 pt table cells: the student listing has thirteen columns.
const { s, Footer, Header, Detail, Section, Table, SummaryTable } = createReportPdfKit({
  fontSize: 10,
  margin: 54,
  cellFontSize: 8,
});

// Plain amounts: the peso sign is outside Helvetica's built-in encoding.
const amount = (n: number) => n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Figures = Pick<CouncilReportStudentRow, "finances" | "discipline">;

const FIGURES: ReportColumn<Figures>[] = [
  { label: "Fees", width: "8%", value: (r) => amount(r.finances.feesAmount) },
  { label: "Fines", width: "8%", value: (r) => amount(r.finances.finesAmount) },
  { label: "Waived", width: "7.5%", value: (r) => amount(r.finances.totalWaivedAmount) },
  { label: "Settled", width: "8%", value: (r) => amount(r.finances.totalSettledAmount) },
  { label: "Outstanding", width: "8.5%", value: (r) => amount(r.finances.totalOutstandingPayable) },
  { label: "Net received", width: "8.5%", value: (r) => amount(r.finances.totalNetReceivedAmount) },
  {
    label: "Demerits active (Office/RLE)",
    width: "10%",
    value: (r) => `${r.discipline.officeDemeritsActive} / ${r.discipline.rleDemeritsActive}`,
  },
  { label: "Waived", width: "6%", value: (r) => String(r.discipline.demeritsWaived) },
  { label: "Merits", width: "6%", value: (r) => String(r.discipline.meritsAwarded) },
];

const COLUMNS: ReportColumn<CouncilReportStudentRow>[] = [
  { label: "Student no.", width: "9.5%", value: (r) => r.universityId ?? "—" },
  { label: "Name", width: "16%", value: (r) => r.name },
  { label: "Year", width: "4%", value: (r) => (r.yearLevel === null ? "—" : String(r.yearLevel)) },
  ...FIGURES.map((c) => ({ ...c, align: "right" as const })),
];

function CouncilReportDocument({ report }: { report: CouncilReportData }) {
  const f = report.finances;
  const d = report.discipline;

  return (
    <Document title={`Council Report — ${report.periodLabel}`} author="Project Florence">
      <Page size="A4" orientation="landscape" style={s.page}>
        <Footer />
        <View style={s.content}>
          <Header institution="FACULTY OF NURSING · STUDENT COUNCIL" title="Council Report" period={report.periodLabel} />

          <Detail
            label="Covered terms"
            value={report.coveredTerms
              .map((t) => `${t.term} (${formatManilaDate(t.startsOn)} – ${formatManilaDate(t.endsOn)})`)
              .join("; ")}
          />
          <Detail label="Students listed" value={String(report.students.length)} />
          <Detail label="Date issued" value={formatManilaDate(report.generatedAt)} />
          <Detail
            label="Scope"
            value="Fees and fines issued in the covered terms; Council-generated demerits and Council-endorsed merits only. Amounts in PHP."
          />

          <Section title="I. Fees and Fines (PHP)">
            <SummaryTable
              rows={[
                ["Fees issued", amount(f.feesAmount)],
                ["Fines issued", amount(f.finesAmount)],
                ["Waived", amount(f.totalWaivedAmount)],
                ["Settled", amount(f.totalSettledAmount)],
                ["Under review", amount(f.totalPendingVerificationAmount)],
                ["Outstanding", amount(f.totalOutstandingPayable)],
                ["Gross received", amount(f.totalGrossReceivedAmount)],
                ["Refunded", amount(f.totalRefundedAmount)],
                ["Net received", amount(f.totalNetReceivedAmount)],
              ]}
            />
          </Section>

          <Section title="II. Council Conduct Records">
            <SummaryTable
              rows={[
                ["Council demerits recorded", String(d.demeritsRecorded)],
                ["Active, Office duty", String(d.officeDemeritsActive)],
                ["Active, Clinical (RLE) duty", String(d.rleDemeritsActive)],
                ["Waived", String(d.demeritsWaived)],
                ["Council-endorsed merits awarded", String(d.meritsAwarded)],
              ]}
            />
          </Section>

          <Section title="III. Students">
            <Table
              rows={report.students}
              empty="No students in this period."
              columns={COLUMNS}
              total={["Total", "", "", ...FIGURES.map((c) => c.value(report))]}
            />
          </Section>
        </View>
      </Page>
    </Document>
  );
}

export async function renderCouncilReportPdf(report: CouncilReportData) {
  return new Uint8Array(await renderToBuffer(<CouncilReportDocument report={report} />));
}
