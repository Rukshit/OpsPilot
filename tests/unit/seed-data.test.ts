import { describe, expect, it } from "vitest";
import { generateSyntheticTransactions } from "../../scripts/seed-data";

describe("Synthetic INR transaction dataset", () => {
  const dataset = generateSyntheticTransactions(240, new Date("2026-12-01T12:00:00.000Z"));

  it("generates at least 200 valid INR transactions", () => {
    expect(dataset.length).toBeGreaterThanOrEqual(200);
    expect(dataset.every((tx) => tx.currency === "INR" && tx.amount > 0)).toBe(
      true
    );
  });

  it("includes multiple statuses, payment methods, high-value records, and failure reasons", () => {
    const statuses = new Set(dataset.map((t) => t.status));
    const methods = new Set(dataset.map((t) => t.payment_method));
    const reasons = new Set(
      dataset.filter((t) => t.status === "failed").map((t) => t.failure_reason)
    );
    const highValue = dataset.filter((t) => t.amount > 50000);

    expect(statuses).toEqual(new Set(["success", "failed", "pending"]));
    expect(methods).toEqual(new Set(["upi", "card", "netbanking", "wallet"]));
    expect(reasons.size).toBeGreaterThanOrEqual(5);
    expect(highValue.length).toBeGreaterThanOrEqual(15);
  });
});
