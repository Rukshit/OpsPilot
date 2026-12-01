import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseEnvDiagnostics } from "@/lib/supabase/env";
import { SupabaseRepository } from "@/lib/database/supabase-repository";
import type { OpsRepository } from "@/lib/database/repository";
import type { Profile } from "@/types/opspilot";

export interface ApiSessionContext {
  userId: string;
  profile: Profile;
  repo: OpsRepository;
}

export async function requireApiSession(): Promise<
  | { ok: true; ctx: ApiSessionContext }
  | { ok: false; response: NextResponse }
> {
  const diag = getSupabaseEnvDiagnostics();
  const admin = createSupabaseAdminClient();
  if (!admin || !diag.fullyConfigured) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Supabase is not fully configured. Missing in .env.local: ${diag.missingVars.join(", ")}.`,
          code: "SUPABASE_NOT_CONFIGURED",
          missingVars: diag.missingVars,
        },
        { status: 503 }
      ),
    };
  }

  const auth = await getAuthenticatedContext();
  if (!auth) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required.", code: "UNAUTHORIZED" },
        { status: 401 }
      ),
    };
  }

  return {
    ok: true,
    ctx: {
      userId: auth.userId,
      profile: auth.profile,
      repo: new SupabaseRepository(admin),
    },
  };
}
