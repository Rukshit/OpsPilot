import type { FailureReason, PaymentMethod, TransactionStatus } from "../src/types/opspilot";

export interface SeedTransactionInput {
  transaction_reference: string;
  customer_reference: string;
  amount: number;
  currency: "INR";
  status: TransactionStatus;
  payment_method: PaymentMethod;
  failure_reason: FailureReason | null;
  retry_count: number;
  last_retry_at: string | null;
  created_at: string;
  updated_at: string;
}

function createPrng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PAYMENT_METHODS: PaymentMethod[] = [
  "upi",
  "upi",
  "upi",
  "card",
  "card",
  "netbanking",
  "wallet",
];

const FAILURE_REASONS: FailureReason[] = [
  "BANK_TIMEOUT",
  "BANK_TIMEOUT",
  "BANK_TIMEOUT",
  "GATEWAY_ERROR",
  "GATEWAY_ERROR",
  "NETWORK_FAILURE",
  "INSUFFICIENT_FUNDS",
  "CARD_DECLINED",
  "INVALID_UPI_PIN",
  "DAILY_LIMIT_EXCEEDED",
];

export function generateSyntheticTransactions(
  count = 240,
  now = new Date()
): SeedTransactionInput[] {
  const rand = createPrng(20261201);
  const rows: SeedTransactionInput[] = [];

  // Anchor "today" start in UTC so date_range='today' queries always match seeded today rows
  const todayStart = new Date(now);
  todayStart.setUTCHours(0, 5, 0, 0);
  const elapsedTodayMs = Math.max(60 * 60 * 1000, now.getTime() - todayStart.getTime());

  for (let i = 0; i < count; i++) {
    const seq = String(i + 1).padStart(4, "0");
    let createdAtMs: number;

    if (i < 42) {
      // Today bucket (42 transactions)
      createdAtMs = todayStart.getTime() + Math.floor(rand() * elapsedTodayMs);
    } else if (i < 120) {
      // Past 1-6 days ("this week", strictly prior to todayStart)
      const daysAgo = 1 + Math.floor(rand() * 6);
      const hourOffset = Math.floor(rand() * 20) * 3600 * 1000;
      createdAtMs = todayStart.getTime() - daysAgo * 86400 * 1000 + hourOffset;
    } else {
      // Past 7-27 days ("this month")
      const daysAgo = 7 + Math.floor(rand() * 21);
      const hourOffset = Math.floor(rand() * 20) * 3600 * 1000;
      createdAtMs = todayStart.getTime() - daysAgo * 86400 * 1000 + hourOffset;
    }

    const createdAt = new Date(Math.min(createdAtMs, now.getTime() - 60000));

    // Status distribution: ~66% success, ~26% failed, ~8% pending
    const statusRoll = rand();
    let status: TransactionStatus = "success";
    if (i < 42) {
      // Ensure ~15 failed today with BANK_TIMEOUT as top reason
      if (i % 3 === 0 || (i < 16 && statusRoll < 0.45)) {
        status = "failed";
      } else if (statusRoll > 0.92) {
        status = "pending";
      }
    } else if (statusRoll < 0.25) {
      status = "failed";
    } else if (statusRoll < 0.33) {
      status = "pending";
    }

    const paymentMethod =
      PAYMENT_METHODS[Math.floor(rand() * PAYMENT_METHODS.length)];

    // Realistic INR amounts including ~12% high-value > ₹50,000
    let amount: number;
    if (i % 9 === 0) {
      amount = Math.round((52000 + rand() * 133000) * 100) / 100;
    } else if (i % 4 === 0) {
      amount = Math.round((12000 + rand() * 35000) * 100) / 100;
    } else {
      amount = Math.round((350 + rand() * 11500) * 100) / 100;
    }

    let failureReason: FailureReason | null = null;
    let retryCount = 0;
    let lastRetryAt: string | null = null;

    if (status === "failed") {
      if (i < 42 && i % 2 === 0) {
        failureReason = "BANK_TIMEOUT";
      } else {
        failureReason =
          FAILURE_REASONS[Math.floor(rand() * FAILURE_REASONS.length)];
      }
      const retryRoll = rand();
      if (retryRoll < 0.25) {
        retryCount = 1;
      } else if (retryRoll < 0.35) {
        retryCount = 3; // Maxed out retry_count for eligibility filtering
      }
      if (retryCount > 0) {
        lastRetryAt = new Date(createdAt.getTime() + 1800 * 1000).toISOString();
      }
    }

    const customerNum = 1001 + ((i * 37) % 140);
    const iso = createdAt.toISOString();

    rows.push({
      transaction_reference: `TXN-2026-${seq}`,
      customer_reference: `CUST-${customerNum}`,
      amount,
      currency: "INR",
      status,
      payment_method: paymentMethod,
      failure_reason: failureReason,
      retry_count: retryCount,
      last_retry_at: lastRetryAt,
      created_at: iso,
      updated_at: iso,
    });
  }

  return rows;
}
