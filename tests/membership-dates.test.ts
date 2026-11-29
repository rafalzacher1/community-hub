import { describe, it, expect } from "vitest";
import {
  addMonthsUtc,
  computePeriodEnd,
  isPastGrace,
  nextFixedRenewalDate,
  parseMonthDay,
} from "../app/lib/membership/dates.server";

describe("membership period maths", () => {
  it("parses MM-DD fixed renewal anchors", () => {
    expect(parseMonthDay("03-15")).toEqual({ month: 3, day: 15 });
    expect(parseMonthDay("bad")).toBeNull();
  });

  it("computes next fixed-date renewal in UTC", () => {
    const from = new Date("2025-01-10T12:00:00.000Z");
    const next = nextFixedRenewalDate(from, "03-15");
    expect(next?.toISOString()).toBe("2025-03-15T23:59:59.999Z");
    const after = new Date("2025-06-01T00:00:00.000Z");
    const next2 = nextFixedRenewalDate(after, "03-15");
    expect(next2?.getUTCFullYear()).toBe(2026);
  });

  it("rolling mode adds period months", () => {
    const start = new Date("2025-06-01T00:00:00.000Z");
    const end = computePeriodEnd(
      { periodMonths: 12, renewalMode: "rolling", fixedRenewalMonthDay: null },
      start
    );
    expect(end?.toISOString()).toBe(addMonthsUtc(start, 12).toISOString());
  });

  it("respects grace after expiry", () => {
    const exp = "2025-06-01T00:00:00.000Z";
    expect(isPastGrace(exp, 7, new Date("2025-06-05T00:00:00.000Z"))).toBe(false);
    expect(isPastGrace(exp, 7, new Date("2025-06-10T00:00:00.000Z"))).toBe(true);
  });
});