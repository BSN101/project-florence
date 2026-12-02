import "server-only";

import { parseReportCsvParams } from "@/features/discipline/report-calculations";
import { isAuthorizedCouncilFinancialViewer } from "@/features/finance/contracts";
import { getAccessContext } from "@/server/auth/access-context";
import { AccessDeniedError } from "@/server/auth/require-workspace";

import type { CouncilReportData } from "./contracts";
import { getCouncilReport } from "./queries";

const TEXT_HEADERS = {
  "Content-Type": "text/plain; charset=utf-8",
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

const text = (body: string, status: number) => new Response(body, { status, headers: TEXT_HEADERS });

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/**
 * Serves the FL-046 Council report as a download (CSV or PDF) to Council Executive and Operations.
 * Handles session, role and parameter checks; `render` only turns the authorized report into a file body.
 */
export async function serveCouncilReportDownload(
  searchParams: URLSearchParams,
  file: {
    extension: "csv" | "pdf";
    contentType: string;
    render: (report: CouncilReportData) => BodyInit | Promise<BodyInit>;
  }
): Promise<Response> {
  const access = await getAccessContext();
  if (access.status === "unauthenticated") return text("Authentication required.", 401);
  if (access.status === "error") return text("Unable to verify access. Try again later.", 503);
  if (
    access.status === "unavailable" ||
    !access.workspaces.includes("council") ||
    !isAuthorizedCouncilFinancialViewer(access.councilRole)
  ) {
    return text("Council Executive or Operations access required.", 403);
  }

  const params = parseReportCsvParams(searchParams);
  if (!params) return text("Invalid report parameters.", 400);

  try {
    const report = await getCouncilReport(params);
    if (!report) return text("Requested report period is unavailable.", 400);

    const term = report.scope === "semester" ? slug(report.coveredTerms[0]?.term ?? "") : "";
    const filename = `florence-council-report-ay${report.academicYearStart}-${report.academicYearStart + 1}${term ? `-${term}` : ""}.${file.extension}`;

    return new Response(await file.render(report), {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    if (error instanceof AccessDeniedError) return text("Council Executive or Operations access required.", 403);
    return text("Unable to generate Council report.", 500);
  }
}
