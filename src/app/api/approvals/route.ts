import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/api/context";
import type { ApprovalStatus } from "@/types/opspilot";

export async function GET(request: NextRequest) {
  const session = await requireApiSession();
  if (!session.ok) return session.response;

  const { ctx } = session;
  const statusParam = request.nextUrl.searchParams.get("status");
  const status =
    statusParam === "pending" ||
    statusParam === "approved" ||
    statusParam === "rejected"
      ? (statusParam as ApprovalStatus)
      : undefined;

  try {
    const approvals = await ctx.repo.listApprovals({
      requestedBy: ctx.profile.role === "admin" ? undefined : ctx.userId,
      status,
    });
    return NextResponse.json({ data: approvals });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list approvals" },
      { status: 500 }
    );
  }
}
