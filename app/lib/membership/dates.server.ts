/** UTC date helpers for membership periods (testable with injected clocks). */

export type ClockFn = () => Date;

export const defaultClock: ClockFn = () => new Date();

export function utcIso(d: Date): string {
  return d.toISOString();
}

export function addMonthsUtc(from: Date, months: number): Date {
  const d = new Date(from.getTime());
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() < day) {
    d.setUTCDate(0);
  }
  return d;
}

/** `fixed_renewal_month_day` format: `MM-DD` (UTC). */
export function parseMonthDay(mmdd: string): { month: number; day: number } | null {
  const m = /^(\d{2})-(\d{2})$/.exec(mmdd.trim());
  if (!m) return null;
  const month = Number.parseInt(m[1], 10);
  const day = Number.parseInt(m[2], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { month, day };
}

/** Next renewal instant on or after `from` for a fixed calendar anchor. */
export function nextFixedRenewalDate(from: Date, fixedMonthDay: string): Date | null {
  const parts = parseMonthDay(fixedMonthDay);
  if (!parts) return null;
  const { month, day } = parts;
  let year = from.getUTCFullYear();
  let candidate = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
  if (candidate.getTime() <= from.getTime()) {
    year += 1;
    candidate = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
  }
  return candidate;
}

export type PeriodTypeInput = {
  periodMonths: number | null;
  renewalMode: "rolling" | "fixed_date";
  fixedRenewalMonthDay: string | null;
};

/** Compute period end from a period start; `null` = lifetime (no expiry). */
export function computePeriodEnd(type: PeriodTypeInput, periodStart: Date): Date | null {
  if (type.periodMonths == null) return null;
  if (type.renewalMode === "fixed_date" && type.fixedRenewalMonthDay) {
    const fixed = nextFixedRenewalDate(periodStart, type.fixedRenewalMonthDay);
    if (fixed) return fixed;
  }
  return addMonthsUtc(periodStart, type.periodMonths);
}

export function gracePeriodEnd(expiresAt: string, graceDays: number): Date {
  const exp = new Date(expiresAt);
  return new Date(exp.getTime() + graceDays * 86_400_000);
}

export function isPastGrace(expiresAt: string | null, graceDays: number, now: Date): boolean {
  if (!expiresAt) return false;
  return now.getTime() > gracePeriodEnd(expiresAt, graceDays).getTime();
}

/** UTC calendar day `YYYY-MM-DD` for cron comparisons. */
export function utcDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** UTC calendar day from an ISO timestamp. */
export function utcDateOnlyFromIso(iso: string): string {
  return utcDateOnly(new Date(iso));
}

/** Add whole UTC days to a `YYYY-MM-DD` string. */
export function addUtcDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map((p) => Number.parseInt(p, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return utcDateOnly(dt);
}