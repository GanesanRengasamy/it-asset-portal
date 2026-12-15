// `useWarrantyReportData(filter, now?)` — joins `assets.json` with
// `warranty.json`, computes each asset's warranty status and days
// remaining, and applies the expiration-period filter.

import { useEffect, useMemo, useRef } from 'react';
import assetsFixture from '../../data/assets.json';
import warrantyFixture from '../../data/warranty.json';
import {
  daysUntilWarrantyEnds,
  getWarrantyStatus,
  isWarrantyInRange,
} from '../assets/warranty';
import type { AssetsFixture } from '../../types/assets';
import type {
  WarrantyFilter,
  WarrantyFixture,
  WarrantyPeriod,
  WarrantyReportError,
  WarrantyReportRow,
  WarrantySummary,
} from '../../types/warranty';

const ASSETS = (assetsFixture as AssetsFixture).assets;
const WARRANTIES = (warrantyFixture as WarrantyFixture).warranties;

export const INVALID_RANGE_MESSAGE = 'The To date must be on or after the From date.';

export interface WarrantyReportData {
  rows: WarrantyReportRow[];
  counts: Record<WarrantyPeriod, number>;
  summary: WarrantySummary;
  error: WarrantyReportError | null;
}

const PERIOD_DAYS: Partial<Record<WarrantyPeriod, number>> = {
  next30: 30,
  next60: 60,
  next90: 90,
};

function matchesPeriod(
  row: WarrantyReportRow,
  period: WarrantyPeriod,
  from?: string,
  to?: string,
): boolean {
  if (period === 'all') return true;
  if (row.endsAt === null || row.daysRemaining === null) return false;
  if (period === 'expired') return row.daysRemaining < 0;
  if (period === 'custom') {
    return Boolean(from && to) && isWarrantyInRange(row.endsAt, from!, to!);
  }
  const days = PERIOD_DAYS[period]!;
  return row.daysRemaining >= 0 && row.daysRemaining <= days;
}

function buildRows(now: Date): WarrantyReportRow[] {
  return ASSETS.map((asset) => {
    const record = WARRANTIES[asset.id];
    const endsAt = record?.endsAt ?? null;
    const daysRemaining = daysUntilWarrantyEnds(endsAt, now);
    const valid = daysRemaining !== null;
    return {
      asset,
      startsAt: valid ? record.startsAt : null,
      endsAt: valid ? endsAt : null,
      daysRemaining,
      status: getWarrantyStatus(endsAt, now),
    };
  }).sort((a, b) => {
    if (a.endsAt === b.endsAt) return a.asset.id.localeCompare(b.asset.id);
    if (a.endsAt === null) return 1;
    if (b.endsAt === null) return -1;
    return a.endsAt.localeCompare(b.endsAt);
  });
}

export function useWarrantyReportData(
  filter: WarrantyFilter,
  now?: Date,
): WarrantyReportData {
  const nowMs = now ? now.getTime() : undefined;
  const all = useMemo(
    () => buildRows(nowMs === undefined ? new Date() : new Date(nowMs)),
    [nowMs],
  );

  const { period, from, to } = filter;
  const invalid = period === 'custom' && Boolean(from && to) && to! < from!;

  const counts = useMemo<Record<WarrantyPeriod, number>>(() => {
    const periods: WarrantyPeriod[] = ['all', 'expired', 'next30', 'next60', 'next90'];
    const result = { custom: 0 } as Record<WarrantyPeriod, number>;
    for (const p of periods) {
      result[p] = all.filter((r) => matchesPeriod(r, p)).length;
    }
    if (from && to && !invalid) {
      result.custom = all.filter((r) => matchesPeriod(r, 'custom', from, to)).length;
    }
    return result;
  }, [all, from, to, invalid]);

  const summary = useMemo<WarrantySummary>(
    () => ({
      expired: all.filter((r) => r.status === 'Expired').length,
      expiringSoon: all.filter((r) => r.status === 'Expiring soon').length,
      active: all.filter((r) => r.status === 'Active').length,
    }),
    [all],
  );

  const filtered = useMemo(
    () => all.filter((r) => matchesPeriod(r, period, from, to)),
    [all, period, from, to],
  );

  // On an invalid range keep showing the last list that was applied.
  const lastRows = useRef<WarrantyReportRow[] | null>(null);
  useEffect(() => {
    if (!invalid) lastRows.current = filtered;
  }, [invalid, filtered]);

  const error: WarrantyReportError | null = invalid
    ? { code: 'INVALID_RANGE', message: INVALID_RANGE_MESSAGE }
    : null;

  return {
    rows: invalid ? (lastRows.current ?? all) : filtered,
    counts,
    summary,
    error,
  };
}

export default useWarrantyReportData;
