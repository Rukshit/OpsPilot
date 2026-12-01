import { describe, expect, it } from "vitest";
import {
  canApproveWorkflow,
  isActionAllowedForRole,
  validatePlanPermissions,
} from "@/lib/rbac/permissions";
import { assertActionRegisteredAndAuthorized } from "@/lib/actions/registry";
import { isTransactionRetryEligible } from "@/lib/actions/retry-rules";
import type { Transaction } from "@/types/opspilot";

describe("RBAC, Action Allowlist & Retry Eligibility", () => {
  it("enforces role permissions across Admin, Analyst, and Operator", () => {
    expect(isActionAllowedForRole("admin", "retry_eligible_transactions")).toBe(true);
    expect(isActionAllowedForRole("operator", "retry_eligible_transactions")).toBe(true);
    expect(isActionAllowedForRole("analyst", "retry_eligible_transactions")).toBe(false);

    expect(isActionAllowedForRole("analyst", "export_report")).toBe(true);
    expect(isActionAllowedForRole("operator", "export_report")).toBe(false);

    const analystCheck = validatePlanPermissions("analyst", [
      "fetch_transactions",
      "retry_eligible_transactions",
    ]);
    expect(analystCheck.allowed).toBe(false);
    expect(analystCheck.deniedActions).toEqual(["retry_eligible_transactions"]);
  });

  it("blocks unregistered actions and unauthorized role execution", () => {
    expect(() =>
      assertActionRegisteredAndAuthorized("drop_database", "admin")
    ).toThrow(/not in the allowlisted registry/);

    expect(() =>
      assertActionRegisteredAndAuthorized("retry_eligible_transactions", "analyst")
    ).toThrow(/not authorized/);
  });

  it("enforces separation of duties on approvals", () => {
    const selfAttempt = canApproveWorkflow("admin", "user-1", "user-1", true);
    expect(selfAttempt.allowed).toBe(false);

    const operatorAttempt = canApproveWorkflow("operator", "user-2", "user-1", true);
    expect(operatorAttempt.allowed).toBe(false);

    const validAdmin = canApproveWorkflow("admin", "admin-1", "operator-1", true);
    expect(validAdmin.allowed).toBe(true);
  });

  it("evaluates retry eligibility deterministically", () => {
    const base: Transaction = {
      id: "t1",
      transaction_reference: "TXN-2026-0001",
      customer_reference: "CUST-1001",
      amount: 1200,
      currency: "INR",
      status: "failed",
      payment_method: "upi",
      failure_reason: "BANK_TIMEOUT",
      retry_count: 1,
      last_retry_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    expect(isTransactionRetryEligible(base).eligible).toBe(true);
    expect(
      isTransactionRetryEligible({ ...base, retry_count: 3 }).eligible
    ).toBe(false);
    expect(
      isTransactionRetryEligible({ ...base, failure_reason: "INSUFFICIENT_FUNDS" })
        .eligible
    ).toBe(false);
    expect(
      isTransactionRetryEligible({ ...base, status: "success" }).eligible
    ).toBe(false);
  });
});
