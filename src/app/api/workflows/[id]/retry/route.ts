import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/api/context";
import { retryFailedWorkflowSafely } from "@/lib/engine/executor";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiSession();
  if (!session.ok) return session.response;
  const { ctx } = session;
  const { id } = await context.params;

  try {
    const wf = await ctx.repo.getWorkflowById(id);
    if (!wf) {
      return NextResponse.json({ error: "Workflow not found" }, { status: 404 });
    }
    if (wf.user_id !== ctx.userId && ctx.profile.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const result = await retryFailedWorkflowSafely({
      repo: ctx.repo,
      workflowId: id,
      actorUserId: ctx.userId,
      actorRole: ctx.profile.role,
    });

    return NextResponse.json({ data: result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Safe retry failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
