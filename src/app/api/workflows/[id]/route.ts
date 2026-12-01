import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/api/context";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiSession();
  if (!session.ok) return session.response;
  const { ctx } = session;
  const { id } = await context.params;

  try {
    const workflow = await ctx.repo.getWorkflowById(id);
    if (!workflow) {
      return NextResponse.json({ error: "Workflow not found" }, { status: 404 });
    }
    if (workflow.user_id !== ctx.userId && ctx.profile.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const [steps, approval] = await Promise.all([
      ctx.repo.getWorkflowSteps(id),
      ctx.repo.getApprovalByWorkflowId(id),
    ]);

    return NextResponse.json({
      data: { workflow, steps, approval },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch workflow" },
      { status: 500 }
    );
  }
}
