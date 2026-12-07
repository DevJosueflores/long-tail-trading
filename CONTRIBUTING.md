# Contributing to Long Tail Trading

Thanks for helping! This project was built for the Long Tail Hackathon
(Superteam × CoinGecko), Trading track.

## How to run

```bash
npm test          # 20 unit tests for the backtest math (node --test, no deps)
npm run serve     # http://localhost:8000 — serves src/
```

No build step, no backend, no framework. The app is static HTML/CSS/JS in
`src/`; the math lives in `src/js/math.js` and is documented in
`docs/backtest-math.md`.

## Rules

- **Never commit API keys.** Keys go in `.env` (see `.env.example`) or in the
  app's key field (localStorage only). Leaked keys are revoked.
- **Tests first for math changes.** Any change to `src/js/math.js` must come
  with tests in `tests/math.test.js` — run `npm test` before opening a PR.
- **Honest data labels.** Live CoinGecko data is labelled `LIVE · CoinGecko`;
  sample data is labelled `DEMO DATA`. Never present sample data as live.
- **Not financial advice.** The disclaimer in the app and README stays.

## Pull requests

One branch per change, small focused PRs, and describe the backtest behaviour
that changed (with a before/after example if possible).
