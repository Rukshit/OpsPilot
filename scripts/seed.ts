import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { generateSyntheticTransactions } from "./seed-data";
import type { UserRole } from "../src/types/opspilot";

function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env) || !process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

const DEMO_USERS: Array<{
  email: string;
  passwordEnv: string;
  full_name: string;
  role: UserRole;
}> = [
  {
    email: "admin@opspilot.demo",
    passwordEnv: "SEED_ADMIN_PASSWORD",
    full_name: "Aarav Mehta",
    role: "admin",
  },
  {
    email: "analyst@opspilot.demo",
    passwordEnv: "SEED_ANALYST_PASSWORD",
    full_name: "Priya Nair",
    role: "analyst",
  },
  {
    email: "operator@opspilot.demo",
    passwordEnv: "SEED_OPERATOR_PASSWORD",
    full_name: "Rohan Kulkarni",
    role: "operator",
  },
];

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !secretKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) in .env.local"
    );
    process.exit(1);
  }

  const admin = createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Verify schema migration and table grants before attempting seed
  const { error: schemaCheck } = await admin
    .from("transactions")
    .select("id", { head: true, count: "exact" });
  if (schemaCheck) {
    console.error(
      `Database check failed (${schemaCheck.code ?? "ERR"}): ${schemaCheck.message || "Apply 0001_initial_schema.sql and 0002_grants.sql in Supabase SQL Editor first."}`
    );
    process.exit(1);
  }

  console.log("1. Seeding demo auth users & profiles (idempotent)...");
  const { data: existingList, error: listError } =
    await admin.auth.admin.listUsers({ perPage: 200 });
  if (listError) throw listError;

  for (const demo of DEMO_USERS) {
    const password = process.env[demo.passwordEnv]?.trim();
    if (!password) {
      console.error(
        `Missing ${demo.passwordEnv} in .env.local. Set demo user passwords in .env.local before seeding.`
      );
      process.exit(1);
    }
    const existing = existingList.users.find((u) => u.email === demo.email);
    let userId = existing?.id;

    if (!userId) {
      const { data: created, error: createError } =
        await admin.auth.admin.createUser({
          email: demo.email,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: demo.full_name,
            role: demo.role,
          },
        });
      if (createError) throw createError;
      userId = created.user.id;
      console.log(`   Created auth user: ${demo.email} (${demo.role})`);
    } else {
      const { error: updateError } = await admin.auth.admin.updateUserById(
        userId,
        {
          password,
          email_confirm: true,
          user_metadata: {
            full_name: demo.full_name,
            role: demo.role,
          },
        }
      );
      if (updateError) throw updateError;
      console.log(`   Verified existing auth user: ${demo.email} (${demo.role})`);
    }

    const { error: profileError } = await admin.from("profiles").upsert(
      {
        id: userId,
        full_name: demo.full_name,
        email: demo.email,
        role: demo.role,
      },
      { onConflict: "id" }
    );
    if (profileError) throw profileError;
  }

  console.log("2. Seeding 240 synthetic INR payment transactions (idempotent upsert)...");
  const transactions = generateSyntheticTransactions(240);

  for (let i = 0; i < transactions.length; i += 80) {
    const batch = transactions.slice(i, i + 80);
    const { error } = await admin
      .from("transactions")
      .upsert(batch, { onConflict: "transaction_reference" });
    if (error) throw error;
  }

  const { data: allRows, error: distError } = await admin
    .from("transactions")
    .select("status");
  if (distError) throw distError;

  const counts = { success: 0, failed: 0, pending: 0 };
  for (const r of allRows ?? []) {
    if (r.status === "success") counts.success += 1;
    else if (r.status === "failed") counts.failed += 1;
    else if (r.status === "pending") counts.pending += 1;
  }

  const { count: profileCount } = await admin
    .from("profiles")
    .select("*", { count: "exact", head: true });

  console.log(
    `Seed complete. Transactions=${allRows?.length ?? 0} (success=${counts.success}, failed=${counts.failed}, pending=${counts.pending}), Profiles=${profileCount ?? 0}`
  );
}

main().catch((err) => {
  console.error("Seed failed:", err instanceof Error ? err.message : "Unknown error");
  process.exit(1);
});
