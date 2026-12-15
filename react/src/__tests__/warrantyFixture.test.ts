import { describe, expect, it } from 'vitest';
import assetsFixture from '../data/assets.json';
import detailFixture from '../data/assetDetail.json';
import warrantyFixture from '../data/warranty.json';
import type { AssetDetailFixture, AssetsFixture } from '../types/assets';
import type { WarrantyFixture } from '../types/warranty';

const assets = (assetsFixture as AssetsFixture).assets;
const warranties = (warrantyFixture as WarrantyFixture).warranties;
const details = (detailFixture as AssetDetailFixture).details;

describe('warranty fixture', () => {
  it('has a record for nearly every asset and a few deliberate gaps', () => {
    const missing = assets.filter((a) => !warranties[a.id]);
    expect(missing.length).toBeGreaterThan(0);
    expect(missing.length).toBeLessThan(20);
  });

  it('only references known assets', () => {
    const ids = new Set(assets.map((a) => a.id));
    expect(Object.keys(warranties).every((id) => ids.has(id))).toBe(true);
  });

  it('ends on or after it starts', () => {
    for (const w of Object.values(warranties)) {
      expect(w.endsAt >= w.startsAt).toBe(true);
    }
  });

  it('keeps the asset detail warranty end dates', () => {
    for (const [id, d] of Object.entries(details)) {
      if (d?.warrantyEndsAt) expect(warranties[id]?.endsAt).toBe(d.warrantyEndsAt);
    }
  });
});
