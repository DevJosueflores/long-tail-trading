// Long Tail Trading — backtest math (pure, no DOM, no network).
// Full derivations: docs/backtest-math.md
// All prices are normalised: r = p1 / p0 (price ratio vs. entry price).

export function impermanentLoss(r) {
  if (!(r > 0) || !Number.isFinite(r)) throw new Error('price ratio must be > 0');
  return (2 * Math.sqrt(r)) / (1 + r) - 1; // <= 0, 0 at r = 1
}

export function hodlValue(initial, r) {
  if (!(initial >= 0)) throw new Error('initial must be >= 0');
  if (!(r > 0)) throw new Error('price ratio must be > 0');
  return initial * (1 + r) / 2; // 50% volatile token, 50% stable
}

export function lpValue(initial, r) {
  // Constant-product (Uniswap v2 / Raydium CPMM) LP value, no fees.
  if (!(initial >= 0)) throw new Error('initial must be >= 0');
  if (!(r > 0)) throw new Error('price ratio must be > 0');
  return initial * Math.sqrt(r);
}

export function concentratedLpValue(initial, r, lower, upper) {
  // Concentrated liquidity (Uniswap v3 / Orca Whirlpool / Meteora DLMM-style).
  // lower/upper are price ratios vs. entry (e.g. 0.8 / 1.25). Exact CL formula
  // (see docs/backtest-math.md). Full range (0, Infinity) reduces to lpValue().
  if (!(initial >= 0)) throw new Error('initial must be >= 0');
  if (!(r > 0) || !(lower > 0) || !(upper > lower)) throw new Error('invalid range');
  const sa = Math.sqrt(lower), sb = Math.sqrt(upper);
  const L = initial / (2 - sa - 1 / sb); // liquidity from entry value (p0 = 1)
  if (r <= lower) return L * r * (1 / sa - 1 / sb); // fully in volatile token
  if (r >= upper) return L * (sb - sa);             // fully in stable token
  return L * (2 * Math.sqrt(r) - sa - r / sb);      // inside range
}

export function isActive(r, lower, upper) { return r >= lower && r <= upper; }

/**
 * Backtest an LP position over a price series.
 * @param {Object} o
 * @param {number[]} o.prices  daily (or hourly) prices, first = entry price
 * @param {number} o.initial   USD deposited (default 1000)
 * @param {number} o.feeTier   pool fee, e.g. 0.0025 = 0.25%
 * @param {number} o.tvl       pool TVL in USD (for fee share)
 * @param {number} o.dailyVolume pool daily volume in USD (flat estimate per step)
 * @param {number} o.lower / o.upper  concentrated range as price ratios (default full range)
 * @returns {{finalLp, finalHodl, fees, il, netVsHodl, lpReturnPct, hodlReturnPct, activeSteps, steps, lpSeries, hodlSeries}}
 */
export function backtest(o) {
  const { prices } = o;
  if (!Array.isArray(prices) || prices.length < 2) throw new Error('prices needs >= 2 points');
  if (prices.some((p) => !(p > 0))) throw new Error('prices must be > 0');
  const initial = o.initial ?? 1000;
  const feeTier = o.feeTier ?? 0.0025;
  const tvl = o.tvl ?? 1_000_000;
  const dailyVolume = o.dailyVolume ?? 0;
  const lower = o.lower ?? 0, upper = o.upper ?? Infinity;
  if (!(initial > 0) || !(feeTier >= 0) || !(tvl > 0) || !(dailyVolume >= 0)) {
    throw new Error('invalid backtest inputs');
  }
  const p0 = prices[0];
  const share = initial / tvl; // simplified: constant pool share
  let fees = 0, activeSteps = 0;
  const lpSeries = [], hodlSeries = [];
  for (let i = 0; i < prices.length; i++) {
    const r = prices[i] / p0;
    const active = isActive(r, lower, upper);
    if (i > 0 && active) { fees += dailyVolume * feeTier * share; activeSteps++; }
    const lp = lower === 0 && upper === Infinity ? lpValue(initial, r)
      : concentratedLpValue(initial, r, lower, upper);
    lpSeries.push(lp);
    hodlSeries.push(hodlValue(initial, r));
  }
  const finalLp = lpSeries.at(-1), finalHodl = hodlSeries.at(-1);
  const il = impermanentLoss(prices.at(-1) / p0);
  return {
    finalLp, finalHodl, fees,
    il, // IL of a full-range position at the final price (reference)
    netVsHodl: finalLp + fees - finalHodl,
    lpReturnPct: (finalLp + fees) / initial - 1,
    hodlReturnPct: finalHodl / initial - 1,
    activeSteps, steps: prices.length - 1,
    lpSeries, hodlSeries,
  };
}
