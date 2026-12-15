import type { WarrantyStatus } from '../../types/warranty';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const WARRANTY_WINDOW_DAYS = 30;

function startOfUtcDay(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/**
 * True when the ISO date falls between today and today + `days`
 * (inclusive), compared as UTC calendar days. Missing or invalid
 * dates are never expiring.
 */
export function isWarrantyExpiringWithinDays(
  warrantyEndsAt: string | undefined | null,
  days: number = WARRANTY_WINDOW_DAYS,
  now: Date = new Date(),
): boolean {
  if (!warrantyEndsAt) return false;
  const ends = new Date(warrantyEndsAt);
  if (Number.isNaN(ends.getTime())) return false;
  const diff = (startOfUtcDay(ends) - startOfUtcDay(now)) / MS_PER_DAY;
  return diff >= 0 && diff <= days;
}

export function countWarrantyExpiring(
  details: Record<string, { warrantyEndsAt?: string } | undefined>,
  now: Date = new Date(),
): number {
  return Object.values(details).filter((d) =>
    isWarrantyExpiringWithinDays(d?.warrantyEndsAt, WARRANTY_WINDOW_DAYS, now),
  ).length;
}

function parseEnd(warrantyEndsAt: string | undefined | null): number | null {
  if (!warrantyEndsAt) return null;
  const ends = new Date(warrantyEndsAt);
  return Number.isNaN(ends.getTime()) ? null : startOfUtcDay(ends);
}

/**
 * Whole UTC calendar days from `now` to the end date (negative once
 * expired). Null for a missing or invalid date.
 */
export function daysUntilWarrantyEnds(
  warrantyEndsAt: string | undefined | null,
  now: Date = new Date(),
): number | null {
  const ends = parseEnd(warrantyEndsAt);
  if (ends === null) return null;
  return (ends - startOfUtcDay(now)) / MS_PER_DAY;
}

export function getWarrantyStatus(
  warrantyEndsAt: string | undefined | null,
  now: Date = new Date(),
): WarrantyStatus {
  const days = daysUntilWarrantyEnds(warrantyEndsAt, now);
  if (days === null) return 'No warranty data';
  if (days < 0) return 'Expired';
  if (days <= WARRANTY_WINDOW_DAYS) return 'Expiring soon';
  return 'Active';
}

/** True when the end date is within `from`..`to` (ISO dates, inclusive). */
export function isWarrantyInRange(
  warrantyEndsAt: string | undefined | null,
  from: string,
  to: string,
): boolean {
  const ends = parseEnd(warrantyEndsAt);
  const start = parseEnd(from);
  const end = parseEnd(to);
  if (ends === null || start === null || end === null) return false;
  return ends >= start && ends <= end;
}
