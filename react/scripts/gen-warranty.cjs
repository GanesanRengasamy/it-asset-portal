// One-off generator for src/data/warranty.json (not shipped in the bundle).
// Run with: node scripts/gen-warranty.cjs
//
// Deterministic (fixed xorshift32 seed, fixed reference date, no
// Math.random or Date.now): the output is byte-identical across runs.
// One record per asset in assets.json, except a few left out on purpose
// so the "No warranty data" case is covered. End dates are spread
// around REFERENCE_DATE over the Expired, 30, 60 and 90 day buckets.
// The five `warrantyEndsAt` values in assetDetail.json are kept.

const fs = require('fs');
const path = require('path');

const REFERENCE_DATE = Date.UTC(2026, 11, 15);
const DAY = 24 * 60 * 60 * 1000;

const assets = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../src/data/assets.json'), 'utf8').replace(/^\uFEFF/, ''),
).assets;
const details = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../src/data/assetDetail.json'), 'utf8').replace(/^\uFEFF/, ''),
).details;

let _rngState = 0xBADA55;
function rand() {
  let x = _rngState | 0;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  _rngState = x | 0;
  return (x >>> 0) / 0x100000000;
}
function randInt(min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const parse = (s) => Date.parse(s + 'T00:00:00Z');

// Day offsets from REFERENCE_DATE for each bucket; null = purchased + 1-3 years.
const BUCKETS = [
  () => randInt(-300, -1), // Expired
  () => randInt(0, 30), // within 30 days
  () => randInt(31, 60),
  () => randInt(61, 90),
  () => null,
  () => null,
  () => null,
  () => null,
];

const warranties = {};
assets.forEach((asset, i) => {
  const bucket = BUCKETS[i % BUCKETS.length];
  const offset = bucket();
  const missing = i % 23 === 22;
  const detailEnd = details[asset.id] && details[asset.id].warrantyEndsAt;
  const purchased = parse(asset.purchased);

  let end;
  if (detailEnd) {
    end = parse(detailEnd);
  } else if (offset !== null) {
    end = REFERENCE_DATE + offset * DAY;
  } else {
    end = purchased + randInt(1, 3) * 365 * DAY;
  }
  if (missing && !detailEnd) return;

  // Start is the purchase date unless the warranty would end before it.
  const start = purchased <= end ? purchased : end - 365 * DAY;
  warranties[asset.id] = { startsAt: iso(start), endsAt: iso(end) };
});

fs.writeFileSync(
  path.join(__dirname, '../src/data/warranty.json'),
  JSON.stringify({ warranties }, null, 2) + '\n',
);
console.log(`Wrote ${Object.keys(warranties).length} of ${assets.length} warranty records.`);
