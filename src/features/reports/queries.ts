import "server-only";

import { countCouncilDiscipline, formatAcademicYearLabel, formatReportTermLabel } from "@/features/discipline/report-calculations";
import { summarizeReportFinances } from "@/features/finance/calculations";
import { allRows, assertAuthorizedCouncilManager } from "@/features/finance/queries";
import { getRoster } from "@/features/students/queries";
import { sortName } from "@/lib/format-name";
import { createUserClient } from "@/server/db/user-client";

import type { CouncilReportData, CouncilReportStudentRow } from "./contracts";

export type CouncilReportRequest =
  | { scope: "semester"; semesterId: string }
  | { scope: "year"; academicYearStart: number };

/**
 * Council report (FL-046) for one semester or academic year, for Council Executive and Operations.
 * Lists every student enrolled in a covered term plus anyone with in-scope records there.
 * Returns `null` when the requested period has no semesters.
 */
export async function getCouncilReport(
  request: CouncilReportRequest,
  snapshot: Date = new Date()
): Promise<CouncilReportData | null> {
  const access = await assertAuthorizedCouncilManager();
  const covered = access.semesters
    .filter((s) =>
      request.scope === "semester" ? s.id === request.semesterId : s.academic_year_start === request.academicYearStart
    )
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on));
  if (covered.length === 0) return null;

  const semesterIds = covered.map((s) => s.id);
  const client = await createUserClient();

  // shortcut: reads all refund receipt ids (no semester column), as the payments roster does.
  const [rosters, obligations, paymentItems, payments, refunds, demerits, merits] = await Promise.all([
    Promise.all(covered.map((s) => getRoster(s.id))),
    allRows(
      (from, to) =>
        client
          .from("obligations")
          .select("id, student_id, semester_id, kind, consequence_outcome, description, amount, waived_at, waiver_reason")
          .in("semester_id", semesterIds)
          .order("id")
          .range(from, to),
      "Unable to load student obligations."
    ),
    allRows(
      (from, to) =>
        client
          .from("payment_items")
          .select("payment_id, obligation_id")
          .in("semester_id", semesterIds)
          .order("id")
          .range(from, to),
      "Unable to load payment allocations."
    ),
    allRows(
      (from, to) =>
        client
          .from("payments")
          .select("id, student_id, semester_id, status, record_status, is_receipt_record, receipt_id, amount")
          .in("semester_id", semesterIds)
          .order("id")
          .range(from, to),
      "Unable to load payment records."
    ),
    allRows(
      (from, to) => client.from("payment_refunds").select("receipt_id").order("id").range(from, to),
      "Unable to load payment refunds."
    ),
    allRows(
      (from, to) =>
        client
          .from("demerits")
          .select("student_id, bucket, waived_at")
          .eq("source", "council")
          .in("semester_id", semesterIds)
          .order("id")
          .range(from, to),
      "Unable to load Council demerits."
    ),
    allRows(
      (from, to) =>
        client
          .from("merits")
          .select("student_id")
          .eq("source", "endorsement")
          .in("semester_id", semesterIds)
          .order("id")
          .range(from, to),
      "Unable to load endorsement merits."
    ),
  ]);

  const finances = summarizeReportFinances({ obligations, paymentItems, payments, refunds });
  const discipline = countCouncilDiscipline({ demerits, merits });

  // Oldest term first, so the latest enrollment's year level wins.
  const people = new Map<string, { universityId: string | null; name: string; yearLevel: number | null }>();
  for (const roster of rosters) {
    for (const s of roster) {
      people.set(s.student_id, { universityId: s.university_id, name: sortName(s), yearLevel: s.year_level });
    }
  }
  const unlisted = [...new Set([...finances.byStudent.keys(), ...discipline.byStudent.keys()])].filter(
    (id) => !people.has(id)
  );
  if (unlisted.length > 0) {
    const { data, error } = await client.rpc("florence_discipline_names", { p_ids: unlisted });
    if (error) throw new Error("Unable to load student names.");
    for (const row of data) people.set(row.id, { universityId: row.university_id, name: sortName(row), yearLevel: null });
  }

  const noFinances = summarizeReportFinances({ obligations: [], paymentItems: [], payments: [], refunds: [] }).total;
  const noDiscipline = countCouncilDiscipline({ demerits: [], merits: [] }).total;
  const students: CouncilReportStudentRow[] = [...people]
    .map(([id, person]) => ({
      id,
      ...person,
      finances: finances.byStudent.get(id) ?? noFinances,
      discipline: discipline.byStudent.get(id) ?? noDiscipline,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const first = covered[0];
  return {
    scope: request.scope,
    periodLabel: request.scope === "semester" ? formatReportTermLabel(first) : formatAcademicYearLabel(first.academic_year_start),
    academicYearStart: first.academic_year_start,
    coveredTerms: covered.map((s) => ({ term: s.term, startsOn: s.starts_on, endsOn: s.ends_on })),
    generatedAt: snapshot.toISOString(),
    finances: finances.total,
    discipline: discipline.total,
    students,
  };
}
