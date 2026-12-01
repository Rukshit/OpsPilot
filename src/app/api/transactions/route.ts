import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSession } from "@/lib/api/context";

const QuerySchema = z.object({
  status: z.enum(["success", "failed", "pending"]).optional(),
  method: z.enum(["upi", "card", "netbanking", "wallet"]).optional(),
  dateRange: z.enum(["today", "this_week", "this_month", "all"]).optional(),
  minAmount: z.coerce.number().nonnegative().optional(),
  search: z.string().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export async function GET(request: NextRequest) {
  const session = await requireApiSession();
  if (!session.ok) return session.response;

  const sp = request.nextUrl.searchParams;
  const parsed = QuerySchema.safeParse({
    status: sp.get("status") || undefined,
    method: sp.get("method") || undefined,
    dateRange: sp.get("dateRange") || undefined,
    minAmount: sp.get("minAmount") || undefined,
    search: sp.get("search") || undefined,
    page: sp.get("page") || 1,
    limit: sp.get("limit") || 25,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid transaction query parameters", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await session.ctx.repo.listTransactions({
      status: parsed.data.status,
      payment_method: parsed.data.method,
      date_range: parsed.data.dateRange,
      min_amount: parsed.data.minAmount,
      search: parsed.data.search,
      page: parsed.data.page,
      limit: parsed.data.limit,
    });

    return NextResponse.json({
      data: result.transactions,
      total: result.total,
      page: parsed.data.page,
      limit: parsed.data.limit,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch transactions" },
      { status: 500 }
    );
  }
}
