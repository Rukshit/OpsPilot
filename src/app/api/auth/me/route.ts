import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export async function GET() {
  const configured = Boolean(getSupabasePublicEnv() && createSupabaseAdminClient());
  if (!configured) {
    return NextResponse.json({
      supabaseConfigured: false,
      profile: null,
      pendingApprovalsCount: 0,
    });
  }

  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({
      supabaseConfigured: true,
      profile: null,
      pendingApprovalsCount: 0,
    });
  }

  const admin = createSupabaseAdminClient()!;
  let countQuery = admin
    .from("approvals")
    .select("*", { count: "exact", head: true })
    .eq("status", "pending");

  if (auth.profile.role !== "admin") {
    countQuery = countQuery.eq("requested_by", auth.userId);
  }

  const { count } = await countQuery;

  return NextResponse.json({
    supabaseConfigured: true,
    profile: auth.profile,
    pendingApprovalsCount: count ?? 0,
  });
}
