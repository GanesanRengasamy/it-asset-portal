import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useWarrantyReportData } from '../components/warrantyReport/useWarrantyReportData';
import type { WarrantyFilter } from '../types/warranty';

const NOW = new Date('2026-12-15T10:00:00Z');
const run = (filter: WarrantyFilter) =>
  renderHook(() => useWarrantyReportData(filter, NOW)).result.current;

describe('useWarrantyReportData', () => {
  it('lists every asset for All, sorted by end date with no-data last', () => {
    const { rows } = run({ period: 'all' });
    expect(rows).toHaveLength(210);
    const ends = rows.map((r) => r.endsAt);
    const firstNull = ends.indexOf(null);
    expect(firstNull).toBeGreaterThan(0);
    expect(ends.slice(firstNull).every((e) => e === null)).toBe(true);
    const dated = ends.slice(0, firstNull) as string[];
    expect([...dated].sort()).toEqual(dated);
  });

  it('filters Expired', () => {
    const { rows } = run({ period: 'expired' });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.status === 'Expired' && r.daysRemaining! < 0)).toBe(true);
  });

  it.each([
    ['next30', 30],
    ['next60', 60],
    ['next90', 90],
  ] as const)('filters %s', (period, days) => {
    const { rows } = run({ period });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.daysRemaining! >= 0 && r.daysRemaining! <= days)).toBe(true);
  });

  it('filters a custom range inclusively', () => {
    const all = run({ period: 'all' }).rows.filter((r) => r.endsAt);
    const from = all[10].endsAt!;
    const to = all[20].endsAt!;
    const { rows } = run({ period: 'custom', from, to });
    expect(rows.length).toBeGreaterThanOrEqual(11);
    expect(rows.every((r) => r.endsAt! >= from && r.endsAt! <= to)).toBe(true);
  });

  it('excludes assets with no data unless All', () => {
    expect(run({ period: 'expired' }).rows.some((r) => r.status === 'No warranty data')).toBe(false);
    expect(run({ period: 'all' }).rows.some((r) => r.status === 'No warranty data')).toBe(true);
  });

  it('reports counts and summary', () => {
    const { counts, summary } = run({ period: 'all' });
    expect(counts.all).toBe(210);
    expect(counts.expired).toBe(summary.expired);
    expect(counts.next30).toBe(summary.expiringSoon);
    expect(counts.next60).toBeGreaterThanOrEqual(counts.next30);
    expect(counts.next90).toBeGreaterThanOrEqual(counts.next60);
    expect(summary.expired + summary.expiringSoon + summary.active).toBeLessThanOrEqual(210);
  });

  it('returns INVALID_RANGE when To is before From', () => {
    const result = run({ period: 'custom', from: '2027-02-01', to: '2027-01-01' });
    expect(result.error?.code).toBe('INVALID_RANGE');
    expect(result.error?.message).toBeTruthy();
    expect(run({ period: 'next30' }).error).toBeNull();
  });
});
