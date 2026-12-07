// CoinGecko API client.
// Public /v3 endpoint works without a key (rate-limited); a Demo/Pro key
// raises the limit. Key is NEVER hard-coded: read from the UI field and
// stored only in localStorage on the user's own browser.
// Docs: https://docs.coingecko.com/reference/introduction
const BASE = 'https://api.coingecko.com/api/v3';
const CACHE_TTL_MS = 10 * 60 * 1000;

export function getApiKey() { return (localStorage.getItem('ltg_cg_key') || '').trim(); }
export function setApiKey(k) {
  if (k) localStorage.setItem('ltg_cg_key', k.trim());
  else localStorage.removeItem('ltg_cg_key');
}
export function getKeyKind() { return (localStorage.getItem('ltg_cg_kind') || 'demo'); }
export function setKeyKind(k) { localStorage.setItem('ltg_cg_kind', k); }

function cacheKey(id, days) { return `ltg_cg_${id}_${days}`; }

// Keep the last price of each UTC day (daily closes).
export function toDailyCloses(pairs) {
  const byDay = new Map();
  for (const [t, price] of pairs) byDay.set(new Date(t).toISOString().slice(0, 10), { t, price });
  return [...byDay.values()].sort((a, b) => a.t - b.t);
}

export async function fetchPriceHistory(coinId, days = 90, { signal } = {}) {
  const cached = JSON.parse(localStorage.getItem(cacheKey(coinId, days)) || 'null');
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return { ...cached.data, fromCache: true };

  const url = `${BASE}/coins/${encodeURIComponent(coinId)}/market_chart?vs_currency=usd&days=${days}`;
  const headers = {};
  const key = getApiKey();
  if (key) headers[getKeyKind() === 'pro' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'] = key;

  let res, attempt = 0;
  while (true) {
    res = await fetch(url, { headers, signal });
    if (res.status !== 429 || ++attempt > 2) break;
    const wait = Math.min(60, parseInt(res.headers.get('Retry-After') || '10', 10) || 10) * 1000;
    await new Promise((r) => setTimeout(r, wait)); // 429: respect Retry-After, max 2 retries
  }
  if (!res.ok) {
    const err = new Error(`CoinGecko ${res.status} ${res.statusText}`);
    err.status = res.status;
    throw err;
  }
  const json = await res.json();
  // CoinGecko returns hourly points for days<=90 — downsample to one daily
  // close so fee accrual (per day) and the chart stay correct.
  const data = { prices: toDailyCloses(json.prices), source: 'coingecko' };
  try { localStorage.setItem(cacheKey(coinId, days), JSON.stringify({ at: Date.now(), data })); } catch {}
  return { ...data, fromCache: false };
}
