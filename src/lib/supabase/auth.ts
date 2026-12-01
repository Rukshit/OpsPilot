import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/types/opspilot";

export interface AuthContext {
  userId: string;
  profile: Profile;
}

export async function getAuthenticatedContext(): Promise<AuthContext | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const admin = createSupabaseAdminClient();
  const client = admin ?? supabase;

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("id, full_name, email, role, created_at")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    return null;
  }

  return {
    userId: user.id,
    profile: profile as Profile,
  };
}
