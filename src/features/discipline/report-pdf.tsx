import "server-only";

import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";

import { formatManilaDate } from "@/lib/manila-date";
import { createReportPdfKit } from "@/server/pdf/report-kit";

import type { DisciplinaryBucket } from "./contracts";
import type { StudentDisciplinaryReportData } from "./report-contracts";

// A4 portrait, 12 pt, 1-inch margins: the formal student report format (T-057).
const { s, Footer, Header, Detail, Section, Table, SummaryTable } = createReportPdfKit({ fontSize: 12, margin: 72 });

const duty = (bucket: DisciplinaryBucket) => (bucket === "office" ? "Office" : "RLE");
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

function DisciplinaryReportDocument({ report }: { report: StudentDisciplinaryReportData }) {
  const { office, rle, merits } = report.cumulativeSummary;
  const p = report.periodSummary;
  const yearScope = report.scope === "year";
  const termPrefix = (label: string) => (yearScope ? `${label.split(" · ")[0]}\n` : "");

  const enrollment = report.coveredTerms
    .filter((t) => t.yearLevel !== null)
    .map((t) => `${yearScope ? `${t.term}: ` : ""}Year ${t.yearLevel}, ${t.academicStatus === "irregular" ? "Irregular" : "Regular"}`)
    .join("; ");

  const standing = [office, rle].map((b) => ({ id: b.bucket, ...b }));

  return (
    <Document title={`Student Disciplinary Report — ${report.periodLabel}`} author="Project Florence">
      <Page size="A4" style={s.page}>
        <Footer />
        <View style={s.content}>
          <Header institution="FACULTY OF NURSING" title="Student Disciplinary Report" period={report.periodLabel} />

          <Detail label="Student" value={report.student.fullName} />
          <Detail label="University number" value={report.student.universityId ?? "—"} />
          {enrollment && <Detail label="Year level" value={enrollment} />}
          <Detail label="Date issued" value={formatManilaDate(report.generatedAt)} />

          <Section title={`I. Current Standing (as of ${formatManilaDate(report.asOfDateManila)})`}>
            <Table
              rows={standing}
              empty=""
              columns={[
                { label: "Duty", width: "20%", value: (b) => (b.bucket === "office" ? "Office" : "Clinical (RLE)") },
                { label: "Active demerits", width: "22%", value: (b) => String(b.activeDemerits) },
                { label: "Merits applied", width: "21%", value: (b) => String(b.appliedMerits) },
                { label: "Service credits", width: "22%", value: (b) => String(b.activeServiceCredits) },
                { label: "Balance", width: "15%", value: (b) => days(Math.max(0, b.balance)) },
              ]}
            />
            <Text style={{ marginTop: 6 }}>
              Unused merits available: {days(merits.available)}. Figures are cumulative across all semesters.
            </Text>
          </Section>

          <Section title="II. Summary of the Period">
            <SummaryTable
              rows={[
                ["Demerits recorded", days(p.demeritsRecorded)],
                ["Active, Office duty", days(p.officeDemeritsActive)],
                ["Active, Clinical (RLE) duty", days(p.rleDemeritsActive)],
                ["Waived", days(p.demeritsWaived)],
                ["Merits awarded", days(p.meritsAwarded)],
                ["Merits available, applied, expired", `${p.meritsAvailable}, ${p.meritsApplied}, ${p.meritsExpired}`],
                ["Service duty credited", days(p.serviceCreditsEarned)],
                ["Service credits revoked", days(p.serviceCreditsRevoked)],
              ]}
            />
          </Section>

          <Section title="III. Demerits">
            <Table
              rows={report.demerits}
              empty="No demerits recorded in this period."
              columns={[
                { label: "Date", width: "19%", value: (d) => termPrefix(d.term_label) + formatManilaDate(d.incident_on) },
                { label: "Duty", width: "10%", value: (d) => duty(d.bucket) },
                {
                  label: "Offence",
                  width: "34%",
                  value: (d) =>
                    (d.misconduct_label ?? d.description) +
                    (d.group_unit_count > 1 ? ` (day ${d.incident_unit_index} of ${d.group_unit_count})` : ""),
                },
                { label: "Issued by", width: "19%", value: (d) => d.issuer_label },
                {
                  label: "Status",
                  width: "18%",
                  value: (d) => (d.status === "waived" ? `Waived ${formatManilaDate(d.waived_at)}` : "Active"),
                },
              ]}
            />
          </Section>

          <Section title="IV. Merits">
            <Table
              rows={report.merits}
              empty="No merits awarded in this period."
              columns={[
                { label: "Date", width: "19%", value: (m) => termPrefix(m.term_label) + formatManilaDate(m.awarded_on) },
                { label: "Description", width: "29%", value: (m) => m.description },
                { label: "Awarded by", width: "18%", value: (m) => m.awarder_label },
                { label: "Expires", width: "17%", value: (m) => formatManilaDate(m.expires_on) },
                {
                  label: "Status",
                  width: "17%",
                  value: (m) =>
                    m.status === "applied"
                      ? `Applied${m.applied_bucket ? ` (${duty(m.applied_bucket)})` : ""}`
                      : m.status === "expired" ? "Expired" : "Available",
                },
              ]}
            />
          </Section>

          <Section title="V. Service Duty Credits">
            <Table
              rows={report.serviceCredits}
              empty="No service duty credited in this period."
              columns={[
                { label: "Date", width: "19%", value: (c) => termPrefix(c.term_label) + formatManilaDate(c.issued_at) },
                { label: "Duty", width: "15%", value: (c) => duty(c.bucket) },
                { label: "Supervised by", width: "43%", value: (c) => c.supervisor_label },
                {
                  label: "Status",
                  width: "23%",
                  value: (c) => (c.status === "revoked" ? `Revoked ${formatManilaDate(c.revoked_at)}` : "Credited"),
                },
              ]}
            />
          </Section>
        </View>
      </Page>
    </Document>
  );
}

export async function renderDisciplinaryReportPdf(report: StudentDisciplinaryReportData) {
  return new Uint8Array(await renderToBuffer(<DisciplinaryReportDocument report={report} />));
}
