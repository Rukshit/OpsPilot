import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/api/context";
import { computeDashboardAnalytics } from "@/lib/database/analytics";

export async function GET(request: NextRequest) {
  const session = await requireApiSession();
  if (!session.ok) return session.response;

  const { ctx } = session;
  const rangeParam = request.nextUrl.searchParams.get("range");
  const dateRange =
    rangeParam === "today" ||
    rangeParam === "this_week" ||
    rangeParam === "this_month"
      ? rangeParam
      : "all";

  try {
    const [{ transactions }, workflows] = await Promise.all([
      ctx.repo.listTransactions({ date_range: dateRange, limit: 1000 }),
      ctx.repo.listWorkflows({
        userId: ctx.profile.role === "admin" ? undefined : ctx.userId,
        limit: 50,
      }),
    ]);

    const analytics = computeDashboardAnalytics(transactions, workflows);
    return NextResponse.json({ data: analytics, range: dateRange });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load dashboard data",
      },
      { status: 500 }
    );
  }
}
