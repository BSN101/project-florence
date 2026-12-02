import type { NextRequest } from "next/server";

import { serveCouncilReportDownload } from "@/features/reports/download";
import { renderCouncilReportPdf } from "@/features/reports/pdf";

export async function GET(request: NextRequest) {
  return serveCouncilReportDownload(request.nextUrl.searchParams, {
    extension: "pdf",
    contentType: "application/pdf",
    render: renderCouncilReportPdf,
  });
}
