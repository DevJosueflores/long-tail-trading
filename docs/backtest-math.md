# Backtest math

All formulas use the price ratio `r = p1 / p0` (price at exit / price at entry).
The position starts 50% volatile token / 50% stablecoin, deposit `V0` in USD.

## 1. HODL value

```
HODL = V0 · (1 + r) / 2
```

Half the capital tracks the token price (`r`), half stays in stables.

## 2. Constant-product LP value (Raydium CPMM, Uniswap v2)

```
LP = V0 · √r
```

Derivation: `x·y = k`, price `p = y/x`. Rebalancing to the new price leaves
`LP = 2·√(k·p1)`; with `V0 = 2·√(k·p0)` this gives `V0·√(p1/p0)`.

## 3. Impermanent loss

```
IL = LP / HODL − 1 = 2√r / (1 + r) − 1        (≤ 0, 0 at r = 1)
```

| price move | IL |
|---|---|
| ×2 / ÷2 | −5.72% |
| ×4 / ÷4 | −20.00% |
| ×10 | −42.50% |

IL is "impermanent" only if the price returns to entry; the backtest reports
the realised value at the final price in the chosen window.

## 4. Concentrated liquidity (Orca Whirlpools, Meteora DLMM-style)

Range `[pa, pb]` as price ratios vs. entry (`p0 = 1`). Liquidity `L` from entry value:

```
L = V0 / (2 − √pa − 1/√pb)
V(r) = L · (2√r − √pa − r/√pb)      pa ≤ r ≤ pb   (inside)
V(r) = L · r · (1/√pa − 1/√pb)      r < pa         (all volatile token)
V(r) = L · (√pb − √pa)              r > pb         (all stable token)
```

Full range (`pa → 0, pb → ∞`) reduces exactly to `V0·√r`. The formula is
continuous at both edges (covered by tests). This is the exact Uniswap v3
value formula; Meteora DLMM bins are approximated by the same range model —
a documented simplification, not a bin-by-bin simulation.

## 5. Fees

Fees accrue **only on steps where the price is inside the range**:

```
fee per step = dailyVolume × feeTier × (deposit / TVL)
```

`deposit / TVL` is the (simplified, constant) pool share. `dailyVolume` and
`TVL` are user inputs (defaults $500k / $1M) because pool-level volume is not
in the free CoinGecko price endpoint; a future version can pull pool volume
from the CoinGecko DEX / GeckoTerminal API.

## 6. Net outcome

```
net vs HODL = (LP + fees) − HODL
LP return   = (LP + fees) / V0 − 1
HODL return = HODL / V0 − 1
```

## Simplifications (stated honestly)

- Flat daily volume & TVL over the window; constant pool share (no other LPs entering/leaving).
- No slippage, gas, or rebalance costs; no compounding of fees into the position.
- Prices are CoinGecko daily closes (or the sampled demo series); intraday range excursions are not modelled.
- Meteora DLMM is modelled as a single concentrated range, not discrete bins.
