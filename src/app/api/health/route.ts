import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseEnvDiagnostics } from "@/lib/supabase/env";

function sanitizeDbError(message: string): string {
  // Never reflect URLs with credentials or bearer/secret tokens
  return message
    .replace(/sb_secret_[A-Za-z0-9_-]+/g, "[REDACTED]")
    .replace(/sb_publishable_[A-Za-z0-9_-]+/g, "[REDACTED]")
    .replace(/eyJ[A-Za-z0-9._-]+/g, "[REDACTED]");
}

export async function GET() {
  const diag = getSupabaseEnvDiagnostics();
  const admin = createSupabaseAdminClient();
  const aiConfigured =
    Boolean(process.env.GEMINI_API_KEY) &&
    !process.env.GEMINI_API_KEY?.includes("your-gemini-api-key");

  let dbConnected = false;
  let schemaReady = false;
  let transactionCount: number | null = null;
  let profileCount: number | null = null;
  let dbError: string | null = null;

  if (admin) {
    try {
      const { count: txCount, error: txError } = await admin
        .from("transactions")
        .select("*", { count: "exact", head: true });

      if (txError) {
        dbError = sanitizeDbError(txError.message);
      } else {
        dbConnected = true;
        schemaReady = true;
        transactionCount = txCount ?? 0;

        const { count: profCount } = await admin
          .from("profiles")
          .select("*", { count: "exact", head: true });
        profileCount = profCount ?? 0;
      }
    } catch (err) {
      dbError = sanitizeDbError(
        err instanceof Error ? err.message : "Database connection failed"
      );
    }
  }

  return NextResponse.json({
    status: "ok",
    app: "opspilot",
    supabaseConfigured: diag.fullyConfigured,
    diagnostics: {
      urlValid: diag.urlValid,
      publicKeyConfigured: diag.publicKeyConfigured,
      secretKeyConfigured: diag.secretKeyConfigured,
      publicKeyFormat: diag.publicKeyFormat,
      secretKeyFormat: diag.secretKeyFormat,
      missingVars: diag.missingVars,
    },
    dbConnected,
    schemaReady,
    transactionCount,
    profileCount,
    dbError,
    aiConfigured,
    aiMode: aiConfigured ? "gemini" : "deterministic_fallback",
    timestamp: new Date().toISOString(),
  });
}
