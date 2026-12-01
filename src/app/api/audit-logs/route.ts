import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/api/context";
import type { AuditOutcome } from "@/types/opspilot";

export async function GET(request: NextRequest) {
  const session = await requireApiSession();
  if (!session.ok) return session.response;

  const { ctx } = session;
  const sp = request.nextUrl.searchParams;
  const outcomeParam = sp.get("outcome");
  const outcome =
    outcomeParam === "success" ||
    outcomeParam === "failure" ||
    outcomeParam === "denied" ||
    outcomeParam === "pending"
      ? (outcomeParam as AuditOutcome)
      : undefined;

  try {
    const logs = await ctx.repo.listAuditLogs({
      userId:
        ctx.profile.role === "admin"
          ? sp.get("userId") || undefined
          : ctx.userId,
      action: sp.get("action") || undefined,
      outcome,
      workflowId: sp.get("workflowId") || undefined,
      from: sp.get("from") || undefined,
      to: sp.get("to") || undefined,
      search: sp.get("search") || undefined,
      limit: 150,
    });

    return NextResponse.json({ data: logs });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list audit logs" },
      { status: 500 }
    );
  }
}
