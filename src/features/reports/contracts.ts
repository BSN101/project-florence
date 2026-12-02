import type { CouncilDisciplineCounts, DisciplinaryReportScope } from "@/features/discipline/report-contracts";
import type { ReportFinancialTotals } from "@/features/finance/contracts";

/** One listed student in the Council report (FL-046). */
export type CouncilReportStudentRow = {
  id: string;
  universityId: string | null;
  name: string;
  /** From the latest covered term the student is enrolled in; null when not enrolled in the period. */
  yearLevel: number | null;
  finances: ReportFinancialTotals;
  discipline: CouncilDisciplineCounts;
};

/**
 * Council semester or academic-year report (FL-046): fees and fines issued in the covered terms,
 * Council-generated demerits and Council-endorsed merits. No Faculty or External CI entries.
 */
export type CouncilReportData = {
  scope: DisciplinaryReportScope;
  periodLabel: string;
  academicYearStart: number;
  coveredTerms: { term: string; startsOn: string; endsOn: string }[];
  generatedAt: string;
  finances: ReportFinancialTotals;
  discipline: CouncilDisciplineCounts;
  students: CouncilReportStudentRow[];
};
