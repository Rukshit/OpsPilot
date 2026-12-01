import { describe, expect, it } from "vitest";
import { formatDurationMs, formatINR, formatShortINR } from "@/lib/utils";

describe("OpsPilot formatting utilities", () => {
  it("formats Indian Rupee amounts accurately", () => {
    expect(formatINR(50000)).toContain("50,000");
    expect(formatINR(50000)).toContain("₹");
    expect(formatShortINR(125000)).toBe("₹1.25 L");
  });

  it("calculates step duration labels", () => {
    expect(
      formatDurationMs("2026-12-01T10:00:00.000Z", "2026-12-01T10:00:00.450Z")
    ).toBe("450ms");
    expect(
      formatDurationMs("2026-12-01T10:00:00.000Z", "2026-12-01T10:00:02.500Z")
    ).toBe("2.50s");
    expect(formatDurationMs(null, null)).toBeNull();
  });
});
