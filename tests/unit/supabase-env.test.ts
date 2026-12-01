import { afterEach, describe, expect, it } from "vitest";
import {
  detectKeyFormat,
  getSupabaseEnvDiagnostics,
  getSupabasePublicEnv,
  getSupabaseServiceEnv,
} from "@/lib/supabase/env";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe("Supabase Environment & Dual Key Format Support", () => {
  it("supports modern sb_publishable_ and sb_secret_ keys", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test123";
    process.env.SUPABASE_SECRET_KEY = "sb_secret_test456";
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    expect(getSupabasePublicEnv()).toEqual({
      url: "https://example.supabase.co",
      anonKey: "sb_publishable_test123",
    });
    expect(getSupabaseServiceEnv()).toEqual({
      url: "https://example.supabase.co",
      anonKey: "sb_publishable_test123",
      serviceRoleKey: "sb_secret_test456",
    });

    const diag = getSupabaseEnvDiagnostics();
    expect(diag.fullyConfigured).toBe(true);
    expect(diag.publicKeyFormat).toBe("modern");
    expect(diag.secretKeyFormat).toBe("modern");
  });

  it("supports legacy anon and service_role JWT keys", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    delete process.env.SUPABASE_SECRET_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiJ9.anon";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiJ9.service";

    const diag = getSupabaseEnvDiagnostics();
    expect(diag.fullyConfigured).toBe(true);
    expect(diag.publicKeyFormat).toBe("legacy_jwt");
    expect(diag.secretKeyFormat).toBe("legacy_jwt");
  });

  it("rejects placeholder values cleanly", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://your-project-ref.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_your-key-here";
    process.env.SUPABASE_SECRET_KEY = "sb_secret_your-secret-key-here";

    expect(getSupabasePublicEnv()).toBeNull();
    expect(getSupabaseServiceEnv()).toBeNull();
    expect(detectKeyFormat(null, "public")).toBe("missing");
    expect(getSupabaseEnvDiagnostics().missingVars.length).toBe(3);
  });
});
