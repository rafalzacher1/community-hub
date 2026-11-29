import type { MembershipRecordStatus } from "../permissions";

export type MembershipTypeRow = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  periodMonths: number | null;
  renewalMode: "rolling" | "fixed_date";
  fixedRenewalMonthDay: string | null;
  graceDays: number;
  requiresApproval: boolean;
  isPublic: boolean;
  priceMinor: number | null;
  currency: string;
  sortOrder: number;
  archivedAt: string | null;
};

export type MembershipRecordRow = {
  id: number;
  memberId: number;
  typeId: number;
  status: MembershipRecordStatus;
  joinedAt: string | null;
  currentPeriodStart: string | null;
  expiresAt: string | null;
  approvedBy: number | null;
  approvedAt: string | null;
  suspendedReason: string | null;
  endedAt: string | null;
};

export type TransitionResult = {
  ok: true;
  membershipId: number;
  fromStatus: MembershipRecordStatus | null;
  toStatus: MembershipRecordStatus;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
} | { ok: false; error: string };