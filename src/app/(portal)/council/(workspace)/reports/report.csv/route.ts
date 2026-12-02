import type { NextRequest } from "next/server";

import { serializeCouncilReportCsv } from "@/features/reports/csv";
import { serveCouncilReportDownload } from "@/features/reports/download";
import { formatManilaDate, formatManilaDateTime } from "@/lib/manila-date";

export async function GET(request: NextRequest) {
  return serveCouncilReportDownload(request.nextUrl.searchParams, {
    extension: "csv",
    contentType: "text/csv; charset=utf-8",
    render: (report) =>
      serializeCouncilReportCsv(report, { formatDate: formatManilaDate, formatDateTime: formatManilaDateTime }),
  });
}
