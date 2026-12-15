import { describe, expect, it } from 'vitest';
import {
  daysUntilWarrantyEnds,
  getWarrantyStatus,
  isWarrantyInRange,
} from '../components/assets/warranty';

const NOW = new Date('2026-01-20T10:00:00Z');

describe('getWarrantyStatus', () => {
  it('classifies the boundaries', () => {
    expect(getWarrantyStatus('2026-01-19', NOW)).toBe('Expired');
    expect(getWarrantyStatus('2026-01-20', NOW)).toBe('Expiring soon');
    expect(getWarrantyStatus('2026-02-19', NOW)).toBe('Expiring soon');
    expect(getWarrantyStatus('2026-02-20', NOW)).toBe('Active');
  });

  it('handles missing and invalid dates', () => {
    expect(getWarrantyStatus(undefined, NOW)).toBe('No warranty data');
    expect(getWarrantyStatus(null, NOW)).toBe('No warranty data');
    expect(getWarrantyStatus('nope', NOW)).toBe('No warranty data');
  });
});

describe('daysUntilWarrantyEnds', () => {
  it('is negative once expired', () => {
    expect(daysUntilWarrantyEnds('2026-01-08', NOW)).toBe(-12);
    expect(daysUntilWarrantyEnds('2026-01-20', NOW)).toBe(0);
    expect(daysUntilWarrantyEnds('2026-02-19', NOW)).toBe(30);
  });

  it('is null for missing or invalid dates', () => {
    expect(daysUntilWarrantyEnds(undefined, NOW)).toBeNull();
    expect(daysUntilWarrantyEnds('bad', NOW)).toBeNull();
  });
});

describe('isWarrantyInRange', () => {
  it('is inclusive at both ends', () => {
    expect(isWarrantyInRange('2026-03-01', '2026-03-01', '2026-03-31')).toBe(true);
    expect(isWarrantyInRange('2026-03-31', '2026-03-01', '2026-03-31')).toBe(true);
    expect(isWarrantyInRange('2026-02-28', '2026-03-01', '2026-03-31')).toBe(false);
    expect(isWarrantyInRange('2026-04-01', '2026-03-01', '2026-03-31')).toBe(false);
  });

  it('rejects missing or invalid dates', () => {
    expect(isWarrantyInRange(undefined, '2026-03-01', '2026-03-31')).toBe(false);
    expect(isWarrantyInRange('2026-03-05', 'x', '2026-03-31')).toBe(false);
  });
});
