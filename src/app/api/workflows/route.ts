import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/api/context";
import type { WorkflowStatus } from "@/types/opspilot";

const VALID_STATUSES = new Set<WorkflowStatus>([
  "pending",
  "running",
  "completed",
  "failed",
  "waiting_for_approval",
  "cancelled",
]);

export async function GET(request: NextRequest) {
  const session = await requireApiSession();
  if (!session.ok) return session.response;

  const { ctx } = session;
  const statusParam = request.nextUrl.searchParams.get("status");
  const status =
    statusParam && VALID_STATUSES.has(statusParam as WorkflowStatus)
      ? (statusParam as WorkflowStatus)
      : undefined;

  try {
    const workflows = await ctx.repo.listWorkflows({
      userId: ctx.profile.role === "admin" ? undefined : ctx.userId,
      status,
      limit: 100,
    });

    return NextResponse.json({ data: workflows });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list workflows" },
      { status: 500 }
    );
  }
}
