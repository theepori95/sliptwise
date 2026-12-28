import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPaise,
  formatSignedPaise,
  parseRupeesToPaise,
  parsePercentToBps,
  splitEqualPaise,
  splitExactPaise,
  splitPercentPaise,
  splitSharesPaise,
} from './money';

test('parseRupeesToPaise converts decimal strings without float drift', () => {
  assert.equal(parseRupeesToPaise('10.50'), 1050);
  assert.equal(parseRupeesToPaise('₹1,234.56'), 123456);
  assert.equal(parseRupeesToPaise('19.99'), 1999);
  assert.equal(parseRupeesToPaise('100.1'), 10010);
  assert.equal(parseRupeesToPaise('250'), 25000);
  assert.equal(parseRupeesToPaise('0'), null);
  assert.equal(parseRupeesToPaise('-10'), null);
  assert.equal(parseRupeesToPaise('10.555'), null);
});

test('formatPaise uses Indian numbering and preserves exact paise', () => {
  assert.equal(formatPaise(1050), '₹10.50');
  assert.equal(formatPaise(12345678), '₹1,23,456.78');
  assert.equal(formatPaise(-3334), '-₹33.34');
  assert.equal(formatSignedPaise(50000), '+₹500.00');
  assert.equal(formatSignedPaise(0), '₹0.00');
});

test('equal split assigns remainder paise to the payer', () => {
  const result = splitEqualPaise(10000, ['arjun', 'priya', 'rohan'], 'priya');
  assert.equal(result.ok, true);
  assert.deepEqual(result.splits, [
    { uid: 'arjun', paise: 3333 },
    { uid: 'priya', paise: 3334 }, // remainder paisa goes to payer
    { uid: 'rohan', paise: 3333 },
  ]);
  const sum = result.splits.reduce((acc, s) => acc + s.paise, 0);
  assert.equal(sum, 10000);
});

test('equal split with 2-paisa remainder goes to payer', () => {
  const result = splitEqualPaise(1001, ['a', 'b', 'c'], 'c');
  assert.equal(result.ok, true);
  assert.deepEqual(result.splits, [
    { uid: 'a', paise: 333 },
    { uid: 'b', paise: 333 },
    { uid: 'c', paise: 335 },
  ]);
});

test('exact split rejects mismatch and accepts exact sum', () => {
  const bad = splitExactPaise(10000, [
    { uid: 'a', paise: 4000 },
    { uid: 'b', paise: 5000 },
  ]);
  assert.equal(bad.ok, false);
  assert.match(bad.error ?? '', /₹10\.00 remaining/);

  const good = splitExactPaise(10000, [
    { uid: 'a', paise: 4000 },
    { uid: 'b', paise: 6000 },
  ]);
  assert.equal(good.ok, true);
  assert.equal(good.splits.reduce((acc, s) => acc + s.paise, 0), 10000);
});

test('percent split uses integer basis points and sums exactly to total', () => {
  assert.equal(parsePercentToBps('33.33'), 3333);
  assert.equal(parsePercentToBps('33.34'), 3334);

  const bad = splitPercentPaise(
    10000,
    [
      { uid: 'a', bps: 5000 },
      { uid: 'b', bps: 4000 },
    ],
    'a'
  );
  assert.equal(bad.ok, false);
  assert.match(bad.error ?? '', /10\.00% remaining/);

  const good = splitPercentPaise(
    10000,
    [
      { uid: 'a', bps: 3333 },
      { uid: 'b', bps: 3333 },
      { uid: 'c', bps: 3334 },
    ],
    'a'
  );
  assert.equal(good.ok, true);
  assert.equal(good.splits.reduce((acc, s) => acc + s.paise, 0), 10000);
});

test('shares split allocates integer weights accurately (2 tickets vs 1 ticket)', () => {
  const result = splitSharesPaise(
    10000,
    [
      { uid: 'a', shares: 2 },
      { uid: 'b', shares: 1 },
    ],
    'a'
  );
  assert.equal(result.ok, true);
  assert.deepEqual(result.splits, [
    { uid: 'a', paise: 6667 },
    { uid: 'b', paise: 3333 },
  ]);
  assert.equal(result.splits.reduce((acc, s) => acc + s.paise, 0), 10000);
});
