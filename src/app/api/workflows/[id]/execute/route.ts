import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/api/context";
import { executeWorkflowById } from "@/lib/engine/executor";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiSession();
  if (!session.ok) return session.response;
  const { ctx } = session;
  const { id } = await context.params;

  const body = await request.json().catch(() => ({}));
  const idempotencyKey =
    request.headers.get("Idempotency-Key") ??
    (typeof body?.idempotencyKey === "string" ? body.idempotencyKey : undefined);
  const simulateStepFailureAction =
    typeof body?.simulateStepFailureAction === "string"
      ? body.simulateStepFailureAction
      : undefined;

  try {
    const result = await executeWorkflowById({
      repo: ctx.repo,
      workflowId: id,
      actorUserId: ctx.userId,
      actorRole: ctx.profile.role,
      idempotencyKey,
      simulateStepFailureAction,
    });

    return NextResponse.json({ data: result });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Workflow execution failed";
    const status = message.includes("not found")
      ? 404
      : message.includes("Forbidden") ||
          message.includes("not authorized") ||
          message.includes("Approval required")
        ? 403
        : message.includes("Duplicate execution")
          ? 409
          : 400;

    return NextResponse.json({ error: message }, { status });
  }
}
