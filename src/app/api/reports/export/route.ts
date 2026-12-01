import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/api/context";
import { ROLE_CAPABILITIES } from "@/lib/rbac/permissions";
import { recordAuditEvent } from "@/lib/engine/audit";

export async function GET(request: NextRequest) {
  const session = await requireApiSession();
  if (!session.ok) return session.response;
  const { ctx } = session;

  if (!ROLE_CAPABILITIES[ctx.profile.role].canExportReports) {
    await recordAuditEvent(ctx.repo, {
      userId: ctx.userId,
      action: "export_report_denied",
      resourceType: "report",
      resourceId: "csv",
      outcome: "denied",
      metadata: { role: ctx.profile.role },
    });
    return NextResponse.json(
      { error: `Role '${ctx.profile.role}' is not permitted to export CSV reports.` },
      { status: 403 }
    );
  }

  const workflowId = request.nextUrl.searchParams.get("workflowId");
  if (!workflowId) {
    return NextResponse.json(
      { error: "workflowId query parameter is required" },
      { status: 400 }
    );
  }

  try {
    const workflow = await ctx.repo.getWorkflowById(workflowId);
    if (!workflow) {
      return NextResponse.json({ error: "Workflow not found" }, { status: 404 });
    }
    if (workflow.user_id !== ctx.userId && ctx.profile.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const csvContent = workflow.result_summary?.csvContent as string | undefined;
    if (!csvContent) {
      return NextResponse.json(
        { error: "No verified CSV report attached to this workflow" },
        { status: 404 }
      );
    }

    await recordAuditEvent(ctx.repo, {
      userId: ctx.userId,
      workflowId,
      action: "export_report_downloaded",
      resourceType: "report",
      resourceId: workflowId,
      outcome: "success",
      metadata: { byteLength: Buffer.byteLength(csvContent, "utf8") },
    });

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="opspilot-report-${workflowId.slice(0, 8)}.csv"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to export report" },
      { status: 500 }
    );
  }
}
