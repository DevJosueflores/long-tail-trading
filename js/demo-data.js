// Demo / sample price data — clearly labelled in the UI as DEMO DATA.
// Deterministic seeded random walk, so the demo is identical on every load
// and the tests / screenshots are reproducible. NOT live prices.
function seededWalk(start, days, drift, vol, seed) {
  let s = seed, price = start;
  const now = Date.now();
  const series = [start];
  for (let i = 1; i <= days; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const shock = (s / 2147483648 - 0.5) * 2 * vol + drift;
    price = Math.max(0.05, price * (1 + shock));
    series.push(price);
  }
  return series.map((p, i) => ({ t: now - (days - i) * 86400000, price: +p.toFixed(4) }));
}

export const DEMO_TOKENS = {
  solana:        { label: 'SOL',  start: 72,  drift: 0.0015, vol: 0.045, seed: 11 },
  'usd-coin':    { label: 'USDC', start: 1,   drift: 0,      vol: 0.0004, seed: 22 },
  bonk:          { label: 'BONK', start: 0.000018, drift: 0.002, vol: 0.07, seed: 33 },
  'jupiter-exchange-solana': { label: 'JUP', start: 0.42, drift: 0.001, vol: 0.055, seed: 44 },
  raydium:       { label: 'RAY',  start: 2.1, drift: 0.0008, vol: 0.06, seed: 55 },
  orca:          { label: 'ORCA', start: 1.8, drift: 0.0005, vol: 0.06, seed: 66 },
};

export function demoPrices(coinId, days = 90) {
  const t = DEMO_TOKENS[coinId] || DEMO_TOKENS.solana;
  return seededWalk(t.start, days, t.drift, t.vol, t.seed);
}
