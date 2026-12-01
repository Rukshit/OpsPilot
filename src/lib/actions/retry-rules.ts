import type { Transaction } from "@/types/opspilot";

export const RETRYABLE_FAILURE_REASONS = new Set([
  "BANK_TIMEOUT",
  "GATEWAY_ERROR",
  "NETWORK_FAILURE",
]);

export const MAX_RETRY_COUNT = 3;

export function isTransactionRetryEligible(tx: Transaction): {
  eligible: boolean;
  reason: string;
} {
  if (tx.status !== "failed") {
    return { eligible: false, reason: `Status is '${tx.status}', not failed` };
  }
  if (tx.retry_count >= MAX_RETRY_COUNT) {
    return {
      eligible: false,
      reason: `Retry limit reached (${tx.retry_count}/${MAX_RETRY_COUNT})`,
    };
  }
  if (!tx.failure_reason || !RETRYABLE_FAILURE_REASONS.has(tx.failure_reason)) {
    return {
      eligible: false,
      reason: `Failure reason '${tx.failure_reason ?? "UNKNOWN"}' is non-transient`,
    };
  }
  return { eligible: true, reason: "Transient failure within retry limit" };
}

/**
 * Deterministic simulated gateway outcome for demonstration purposes.
 * Never connects to real payment gateways or moves real money.
 */
export function computeDeterministicSimulatedRetryOutcome(
  tx: Transaction
): {
  nextStatus: "success" | "failed";
  nextFailureReason: string | null;
} {
  // Deterministic rule: TXNs whose numeric suffix is even or BANK_TIMEOUT with retry_count === 0 recover cleanly;
  // ~15% stay failed with NETWORK_FAILURE to demonstrate partial recovery reporting.
  const digits = Number(tx.transaction_reference.replace(/\D/g, "").slice(-2) || "0");
  if (digits % 7 === 0 && tx.retry_count >= 1) {
    return {
      nextStatus: "failed",
      nextFailureReason: "NETWORK_FAILURE",
    };
  }
  return {
    nextStatus: "success",
    nextFailureReason: null,
  };
}
