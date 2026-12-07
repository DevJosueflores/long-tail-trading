# Architecture

Static web app — no build step, no backend, no framework. Open `src/index.html`
directly or serve the `src/` folder (`npm run serve` → http://localhost:8000).

```
long-tail-trading/
├── README.md
├── package.json            # test + serve scripts only
├── docs/
│   ├── architecture.md     # this file
│   └── backtest-math.md    # formulas, derivations, simplifications
├── src/
│   ├── index.html          # presentation loop + app UI
│   ├── css/style.css       # dark Solana-style theme, responsive
│   └── js/
│       ├── math.js         # pure backtest math (imported by app + tests)
│       ├── demo-data.js    # deterministic seeded sample prices (DEMO mode)
│       ├── coingecko.js    # CoinGecko client: cache, 429 Retry-After, key
│       └── app.js          # UI, canvas charts, demo loop, backtest runner
└── tests/
    └── math.test.js        # node:test, no dependencies
```

## Data flow

```
User picks token/pool/range
  → source = Live? CoinGecko /coins/{id}/market_chart (10-min localStorage cache)
  →        : Demo? demoPrices() seeded walk, labelled DEMO DATA
  → prices[] → backtest() in math.js → LP / HODL / fees / IL / net
  → canvas charts (hand-drawn, no chart CDN — works offline)
```

## CoinGecko integration

- Endpoint: `GET /api/v3/coins/{id}/market_chart?vs_currency=usd&days={days}`
- The endpoint returns hourly points for ≤90 days; `toDailyCloses()` in
  `coingecko.js` reduces them to one daily close, so fee accrual (per day)
  and the charts stay correct.
- Public endpoint works with **no key** (verified 2026-12-07: SOL 7-day history
  returned 200). A Demo/Pro key (header `x-cg-demo-api-key` /
  `x-cg-pro-api-key`) raises the rate limit.
- Key is entered in the UI, stored only in the user's own `localStorage`,
  never hard-coded or committed.
- Rate limits: on HTTP 429 we honour `Retry-After` (max 2 retries), then fall
  back to demo data with a visible warning. Successful responses are cached
  10 minutes in `localStorage`.
- Tokens: `solana`, `usd-coin`, `bonk`, `jupiter-exchange-solana` (JUP),
  `raydium`, `orca` — ids verified against `/coins/list` on 2026-12-07.

## Demo mode & presentation loop

- Demo mode is the default: the app is fully usable with no key and no
  network, with sample prices clearly labelled "DEMO DATA — sample prices,
  not live".
- The presentation section at the top of the page runs a 4-step animated loop
  (pick pool → set range → run backtest → see verdict), auto-advancing every
  3.2 s, with play/pause, clickable step dots, a live mini-chart, and an
  "Enter live demo" button that scrolls to the real app.

## Testing

`npm test` runs `node --test tests/` — pure-math tests only (no network, no
DOM): IL values, LP = HODL·(1+IL), CL continuity / full-range reduction /
out-of-range behaviour, fee accrual only while in range, backtest net outcome.
