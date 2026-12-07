// Unit tests for the backtest math — run: npm test  (node --test, no deps)
import test from 'node:test';
import assert from 'node:assert/strict';
import { impermanentLoss, hodlValue, lpValue, concentratedLpValue, isActive, backtest } from '../src/js/math.js';

const approx = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test('impermanent loss is 0 at no price change', () => assert.ok(approx(impermanentLoss(1), 0)));
test('impermanent loss: 2x price => -5.72%', () => assert.ok(approx(impermanentLoss(2), -0.057190958, 1e-6)));
test('impermanent loss: 4x price => -20%', () => assert.ok(approx(impermanentLoss(4), -0.2)));
test('impermanent loss: price halves => -5.72% (symmetric in ratio)', () => assert.ok(approx(impermanentLoss(0.5), -0.057190958, 1e-6)));
test('impermanent loss rejects non-positive ratio', () => assert.throws(() => impermanentLoss(0)));

test('HODL: $1000, price 2x => $1500', () => assert.equal(hodlValue(1000, 2), 1500));
test('LP (CPMM): $1000, price 2x => $1414.21', () => assert.ok(approx(lpValue(1000, 2), 1414.21356, 1e-3)));
test('LP = HODL * (1 + IL)', () => {
  for (const r of [0.25, 0.5, 1, 2, 4, 9]) {
    assert.ok(approx(lpValue(1000, r), hodlValue(1000, r) * (1 + impermanentLoss(r)), 1e-6));
  }
});

test('concentrated LP: full range reduces to CPMM', () => {
  for (const r of [0.5, 1, 2, 4]) {
    assert.ok(approx(concentratedLpValue(1000, r, 1e-6, 1e6), lpValue(1000, r), 1));
  }
});
test('concentrated LP is continuous at the range edges', () => {
  const lo = 0.8, hi = 1.25;
  assert.ok(approx(concentratedLpValue(1000, lo, lo, hi), concentratedLpValue(1000, lo - 1e-9, lo, hi), 1e-4));
  assert.ok(approx(concentratedLpValue(1000, hi, lo, hi), concentratedLpValue(1000, hi + 1e-9, lo, hi), 1e-4));
});
test('concentrated LP: below range = all volatile (value falls 1:1 with price)', () => {
  const v1 = concentratedLpValue(1000, 0.4, 0.8, 1.25);
  const v2 = concentratedLpValue(1000, 0.2, 0.8, 1.25);
  assert.ok(approx(v2, v1 / 2, 1e-6));
});
test('concentrated LP: above range = all stable (value flat)', () => {
  assert.ok(approx(concentratedLpValue(1000, 2, 0.8, 1.25), concentratedLpValue(1000, 5, 0.8, 1.25)));
});
test('concentrated LP has MORE impermanent loss than full-range (the leverage trade-off)', () => {
  // Narrow range concentrates capital, so the same price move costs more:
  // at the upper edge the position is all stables and worth less than CPMM.
  assert.ok(concentratedLpValue(1000, 1.25, 0.8, 1.25) < lpValue(1000, 1.25));
  assert.ok(concentratedLpValue(1000, 0.8, 0.8, 1.25) < lpValue(1000, 0.8));
});
test('isActive', () => {
  assert.equal(isActive(1, 0.8, 1.25), true);
  assert.equal(isActive(0.5, 0.8, 1.25), false);
  assert.equal(isActive(2, 0.8, 1.25), false);
});

test('backtest: flat prices, no volume => LP = HODL = $1000, no fees, IL 0', () => {
  const r = backtest({ prices: [100, 100, 100], initial: 1000, feeTier: 0.003, tvl: 1e6, dailyVolume: 0 });
  assert.equal(r.finalLp, 1000); assert.equal(r.finalHodl, 1000);
  assert.equal(r.fees, 0); assert.equal(r.il, 0); assert.equal(r.netVsHodl, 0);
});
test('backtest: fees accrue per active step only', () => {
  // 3 steps after entry, price in range [0.9, 1.2] for 2 of them (r=1, 1.1 in; 2 out)
  const r = backtest({ prices: [100, 100, 110, 200], initial: 1000, feeTier: 0.01, tvl: 1000, dailyVolume: 1000, lower: 0.9, upper: 1.2 });
  assert.equal(r.activeSteps, 2);
  assert.equal(r.fees, 2 * 1000 * 0.01 * 1); // volume * fee * share(1000/1000)
});
test('backtest: 2x price, no fees => net = LP - HODL = -$85.79', () => {
  const r = backtest({ prices: [100, 200], initial: 1000, feeTier: 0, tvl: 1e6, dailyVolume: 0 });
  assert.ok(approx(r.netVsHodl, -85.7864, 1e-2));
  assert.ok(approx(r.il, -0.057190958, 1e-6));
});
test('backtest: high fees can overcome IL', () => {
  const r = backtest({ prices: [100, 200], initial: 1000, feeTier: 0.01, tvl: 1000, dailyVolume: 10000 });
  assert.ok(r.fees > 85.79 && r.netVsHodl > 0);
});
test('backtest: out-of-range steps earn no fees (concentrated)', () => {
  const r = backtest({ prices: [100, 100, 100, 100], initial: 1000, feeTier: 0.01, tvl: 1000, dailyVolume: 1000, lower: 1.1, upper: 1.25 });
  assert.equal(r.fees, 0); assert.equal(r.activeSteps, 0);
});
test('backtest rejects bad input', () => {
  assert.throws(() => backtest({ prices: [100] }));
  assert.throws(() => backtest({ prices: [100, 0] }));
});
