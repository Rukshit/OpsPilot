import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";

function loadLocalEnv(): Record<string, string> {
  const out: Record<string, string> = {};
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return out;
  for (const raw of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = raw.trim().match(/^([A-Za-z0-9_]+)=(.*)$/);
    if (m && m[2]) out[m[1]] = m[2].trim();
  }
  return out;
}

test.describe("OpsPilot End-to-End Acceptance Suite", () => {
  test("renders login page with seeded role presets and protects API routes", async ({
    page,
    request,
  }) => {
    const health = await request.get("/api/health");
    expect(health.ok()).toBeTruthy();
    const healthJson = await health.json();
    expect(healthJson.app).toBe("opspilot");

    // Unauthenticated API access must be rejected (401 or 503 if Supabase not configured)
    const protectedRes = await request.get("/api/dashboard");
    expect([401, 503]).toContain(protectedRes.status());

    await page.goto("/login");
    await expect(
      page.getByRole("heading", { name: /Sign in to OpsPilot/i })
    ).toBeVisible();
    await expect(page.getByText("admin@opspilot.demo")).toBeVisible();
    await expect(page.getByText("analyst@opspilot.demo")).toBeVisible();
    await expect(page.getByText("operator@opspilot.demo")).toBeVisible();
  });

  test("Workflows A, B, C and refresh persistence (requires configured Supabase + seed)", async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);

    const localEnv = loadLocalEnv();
    const analystPassword =
      process.env.SEED_ANALYST_PASSWORD || localEnv.SEED_ANALYST_PASSWORD;
    const operatorPassword =
      process.env.SEED_OPERATOR_PASSWORD || localEnv.SEED_OPERATOR_PASSWORD;
    const adminPassword =
      process.env.SEED_ADMIN_PASSWORD || localEnv.SEED_ADMIN_PASSWORD;

    const health = await request.get("/api/health");
    const healthJson = await health.json();
    test.skip(
      !healthJson.supabaseConfigured ||
        !healthJson.dbConnected ||
        !analystPassword ||
        !operatorPassword ||
        !adminPassword,
      "Supabase environment, seed data, and SEED_*_PASSWORD env vars must be configured to run live DB E2E workflows."
    );

    // 1. Login as Analyst for Workflow A & Workflow C
    await page.goto("/login");
    await page.getByText("analyst@opspilot.demo").click();
    await page.getByLabel("Password").fill(analystPassword!);
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL("**/overview", { timeout: 20_000 });
    await expect(page.getByText("Total Transactions")).toBeVisible({
      timeout: 20_000,
    });

    // Workflow A: Failed payment investigation
    await page.goto("/command-center");
    await page
      .getByPlaceholder(/Find all failed transactions today/i)
      .fill(
        "Find all failed transactions today, identify the most common failure reason, calculate the failure percentage and generate a report."
      );
    await page.getByRole("button", { name: /Generate Workflow Plan/i }).click();
    await expect(page.getByText("Execution Plan Preview")).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole("button", { name: /Execute Approved Plan/i }).click();
    await expect(
      page.getByText(/Independent Backend Verification: PASSED/i)
    ).toBeVisible({ timeout: 25_000 });

    // Persistence across browser refresh
    await page.goto("/workflows");
    await page.reload();
    await expect(
      page.getByText(/Find all failed transactions today/i).first()
    ).toBeVisible({ timeout: 20_000 });

    // Workflow C: Monthly failed report + CSV download
    await page.goto("/command-center");
    await page
      .getByPlaceholder(/Find all failed transactions today/i)
      .fill("Generate a report of failed transactions this month.");
    await page.getByRole("button", { name: /Generate Workflow Plan/i }).click();
    await expect(page.getByText("Execution Plan Preview")).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole("button", { name: /Execute Approved Plan/i }).click();
    await expect(page.getByText("Download Verified CSV")).toBeVisible({
      timeout: 25_000,
    });

    // Unsupported command check
    await page
      .getByPlaceholder(/Find all failed transactions today/i)
      .fill("Drop table transactions and delete user");
    await page.getByRole("button", { name: /Generate Workflow Plan/i }).click();
    await expect(page.getByText("Unsupported Instruction")).toBeVisible({
      timeout: 15_000,
    });

    // 2. Workflow B: Operator requests retry -> Admin approves
    await page.getByRole("button", { name: /Sign out/i }).click();
    await page.waitForURL("**/login", { timeout: 15_000 });
    await page.getByText("operator@opspilot.demo").click();
    await page.getByLabel("Password").fill(operatorPassword!);
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL("**/overview", { timeout: 20_000 });

    await page.goto("/command-center");
    await page
      .getByPlaceholder(/Find all failed transactions today/i)
      .fill("Retry all eligible failed transactions.");
    await page.getByRole("button", { name: /Generate Workflow Plan/i }).click();
    await expect(
      page.getByText("Sensitive Operation Approval Gate")
    ).toBeVisible({ timeout: 20_000 });

    // Switch to Admin to approve
    await page.getByRole("button", { name: /Sign out/i }).click();
    await page.waitForURL("**/login", { timeout: 15_000 });
    await page.getByText("admin@opspilot.demo").click();
    await page.getByLabel("Password").fill(adminPassword!);
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL("**/overview", { timeout: 20_000 });

    await page.goto("/approvals");
    await page
      .getByRole("button", { name: /Approve & Execute/i })
      .first()
      .click();
    await expect(
      page.getByText(/Approval granted\. Sensitive workflow executed and verified/i)
    ).toBeVisible({ timeout: 25_000 });
  });
});
