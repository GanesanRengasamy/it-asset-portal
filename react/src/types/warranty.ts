// Types for the Warranty expiration report. Mirrors `src/data/warranty.json`.

import type { Asset } from './assets';

export interface WarrantyRecord {
  startsAt: string; // ISO YYYY-MM-DD
  endsAt: string; // ISO YYYY-MM-DD
}

export interface WarrantyFixture {
  warranties: Record<string, WarrantyRecord>;
}

export type WarrantyStatus =
  | 'Expired'
  | 'Expiring soon'
  | 'Active'
  | 'No warranty data';

export type WarrantyPeriod =
  | 'all'
  | 'expired'
  | 'next30'
  | 'next60'
  | 'next90'
  | 'custom';

export interface WarrantyFilter {
  period: WarrantyPeriod;
  /** Custom range start, ISO YYYY-MM-DD (inclusive). */
  from?: string;
  /** Custom range end, ISO YYYY-MM-DD (inclusive). */
  to?: string;
}

export interface WarrantyReportRow {
  asset: Asset;
  startsAt: string | null;
  endsAt: string | null;
  daysRemaining: number | null;
  status: WarrantyStatus;
}

export interface WarrantyReportError {
  code: 'INVALID_RANGE';
  message: string;
}

export interface WarrantySummary {
  expired: number;
  expiringSoon: number;
  active: number;
}
