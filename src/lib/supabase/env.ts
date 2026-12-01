export type SupabaseKeyFormat = "modern" | "legacy_jwt" | "custom" | "missing";

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return (
    trimmed.includes("your-project-ref") ||
    trimmed.includes("your-key-here") ||
    trimmed.includes("your-secret-key-here") ||
    trimmed.includes("your-supabase-") ||
    trimmed.includes("your-gemini-api-key")
  );
}

function cleanEnvValue(value: string | undefined): string | null {
  if (isPlaceholder(value)) return null;
  return value!.trim();
}

export function isValidHttpUrl(value: string | null): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function detectKeyFormat(
  key: string | null,
  kind: "public" | "secret"
): SupabaseKeyFormat {
  if (!key) return "missing";
  if (kind === "public" && key.startsWith("sb_publishable_")) return "modern";
  if (kind === "secret" && key.startsWith("sb_secret_")) return "modern";
  if (key.startsWith("eyJ")) return "legacy_jwt";
  return "custom";
}

export function getSupabasePublicEnv() {
  const url = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey =
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ??
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  if (!isValidHttpUrl(url) || !anonKey) {
    return null;
  }
  return { url: url!, anonKey };
}

export function getSupabaseServiceEnv() {
  const pub = getSupabasePublicEnv();
  const serviceRoleKey =
    cleanEnvValue(process.env.SUPABASE_SECRET_KEY) ??
    cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (!pub || !serviceRoleKey) {
    return null;
  }
  return { ...pub, serviceRoleKey };
}

export function getSupabaseEnvDiagnostics() {
  const url = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const publicKey =
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ??
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const secretKey =
    cleanEnvValue(process.env.SUPABASE_SECRET_KEY) ??
    cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);

  const missingVars: string[] = [];
  if (!isValidHttpUrl(url)) missingVars.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!publicKey) {
    missingVars.push(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY)"
    );
  }
  if (!secretKey) {
    missingVars.push("SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)");
  }

  return {
    urlValid: isValidHttpUrl(url),
    publicKeyConfigured: Boolean(publicKey),
    secretKeyConfigured: Boolean(secretKey),
    publicKeyFormat: detectKeyFormat(publicKey, "public"),
    secretKeyFormat: detectKeyFormat(secretKey, "secret"),
    missingVars,
    fullyConfigured: missingVars.length === 0,
  };
}
