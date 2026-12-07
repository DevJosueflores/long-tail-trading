import { backtest } from './math.js';
import { demoPrices, DEMO_TOKENS } from './demo-data.js';
import { fetchPriceHistory, getApiKey, setApiKey, getKeyKind, setKeyKind } from './coingecko.js';

export const TOKENS = [
  { id: 'solana', symbol: 'SOL', name: 'Solana', pair: 'SOL / USDC' },
  { id: 'usd-coin', symbol: 'USDC', name: 'USD Coin', pair: 'USDC / USDT' },
  { id: 'bonk', symbol: 'BONK', name: 'Bonk', pair: 'BONK / SOL' },
  { id: 'jupiter-exchange-solana', symbol: 'JUP', name: 'Jupiter', pair: 'JUP / USDC' },
  { id: 'raydium', symbol: 'RAY', name: 'Raydium', pair: 'RAY / USDC' },
  { id: 'orca', symbol: 'ORCA', name: 'Orca', pair: 'ORCA / USDC' },
];
export const POOLS = {
  raydium: { label: 'Raydium CPMM', fees: [0.0025] },
  orca: { label: 'Orca Whirlpools (CLMM)', fees: [0.0005, 0.003, 0.01] },
  meteora: { label: 'Meteora DLMM', fees: [0.0025, 0.01] },
};

const $ = (id) => document.getElementById(id);
const fmtUSD = (n) => '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const fmtPct = (n) => (n * 100).toFixed(2) + '%';

/* ---------- charts (hand-drawn canvas, no CDN) ---------- */
function drawLine(canvas, seriesList, { labels = [] } = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth || 640, H = canvas.clientHeight || 220;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.scale(dpr, dpr); ctx.clearRect(0, 0, W, H);
  const all = seriesList.flat();
  let min = Math.min(...all), max = Math.max(...all);
  if (max - min < 1e-9) { max = min + 1; }
  const pad = (max - min) * 0.08; min -= pad; max += pad;
  const colors = ['#14f195', '#f0b90b', '#888'];
  ctx.strokeStyle = 'rgba(255,255,255,.08)';
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0, H * i / 4); ctx.lineTo(W, H * i / 4); ctx.stroke(); }
  seriesList.forEach((s, si) => {
    ctx.strokeStyle = colors[si % colors.length]; ctx.lineWidth = 2; ctx.beginPath();
    s.forEach((v, i) => {
      const x = (i / (s.length - 1)) * (W - 8) + 4;
      const y = H - 6 - ((v - min) / (max - min)) * (H - 12);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
  });
  ctx.fillStyle = '#9aa3b2'; ctx.font = '11px system-ui';
  labels.forEach((l, i) => ctx.fillText(l, 8 + i * 110, 14));
}

/* ---------- presentation / live demo loop ---------- */
const LOOP_STEPS = [
  { title: '1 · Pick a pool', text: 'Choose a Solana token and a Raydium, Orca or Meteora pool — e.g. SOL/USDC on Orca, 0.3% fee.', token: 'solana', pool: 'orca' },
  { title: '2 · Set the range', text: 'Set your deposit and a concentrated-liquidity price range, e.g. −20% / +25% around entry.', token: 'solana', pool: 'orca' },
  { title: '3 · Run the backtest', text: 'We replay real CoinGecko price history through the pool math: IL, fees and LP vs HODL.', token: 'bonk', pool: 'raydium' },
  { title: '4 · See the verdict', text: 'LP beat HODL — or fees didn’t cover impermanent loss. Decide before you deposit a cent.', token: 'bonk', pool: 'raydium' },
];
let loopIdx = 0, loopTimer = null, loopPlaying = true;
function renderLoopStep() {
  const s = LOOP_STEPS[loopIdx];
  $('loop-title').textContent = s.title;
  $('loop-text').textContent = s.text;
  $('loop-token').textContent = (DEMO_TOKENS[s.token]?.label || 'SOL') + ' · ' + (POOLS[s.pool]?.label || '');
  document.querySelectorAll('.loop-dot').forEach((d, i) => d.classList.toggle('active', i === loopIdx));
  $('loop-progress').style.width = ((loopIdx + 1) / LOOP_STEPS.length * 100) + '%';
  // mini preview chart from demo data, so the loop is visibly alive
  const demo = demoPrices(s.token, 90).map((p) => p.price);
  drawLine($('loop-chart'), [demo]);
}
function startLoop() { stopLoop(); loopTimer = setInterval(() => { loopIdx = (loopIdx + 1) % LOOP_STEPS.length; renderLoopStep(); }, 3200); }
function stopLoop() { if (loopTimer) clearInterval(loopTimer); loopTimer = null; }

/* ---------- backtest run ---------- */
let lastResult = null;
async function runBacktest() {
  const tokenId = $('token').value;
  const poolId = $('pool').value;
  const feeTier = parseFloat($('fee').value);
  const initial = parseFloat($('amount').value) || 1000;
  const days = parseInt($('days').value, 10);
  const lowerPct = parseFloat($('lower').value) / 100;
  const upperPct = parseFloat($('upper').value) / 100;
  const tvl = parseFloat($('tvl').value) || 1_000_000;
  const volume = parseFloat($('volume').value) || 0;
  const useLive = $('source-live').checked;
  const status = $('status');
  status.textContent = useLive ? 'Fetching CoinGecko price history…' : 'Loading demo data…';
  $('run').disabled = true;
  try {
    let data, sourceLabel;
    if (useLive) {
      data = await fetchPriceHistory(tokenId, days);
      sourceLabel = data.fromCache ? 'LIVE · CoinGecko (cached 10 min)' : 'LIVE · CoinGecko API';
    } else {
      data = { prices: demoPrices(tokenId, days), source: 'demo' };
      sourceLabel = 'DEMO DATA — sample prices, not live';
    }
    const prices = data.prices.map((p) => p.price);
    const result = backtest({
      prices, initial, feeTier, tvl, dailyVolume: volume,
      lower: 1 + lowerPct, upper: 1 + upperPct,
    });
    lastResult = { result, prices, tokenId, sourceLabel };
    const r = result;
    $('badge').textContent = sourceLabel;
    $('badge').className = 'badge ' + (useLive ? 'live' : 'demo');
    $('res-lp').textContent = fmtUSD(r.finalLp + r.fees);
    $('res-hodl').textContent = fmtUSD(r.finalHodl);
    $('res-il').textContent = fmtPct(r.il);
    $('res-fees').textContent = fmtUSD(r.fees);
    $('res-net').textContent = (r.netVsHodl >= 0 ? '+' : '') + fmtUSD(r.netVsHodl);
    $('res-net').className = 'big ' + (r.netVsHodl >= 0 ? 'good' : 'bad');
    $('res-verdict').textContent = r.netVsHodl >= 0
      ? `LP beat HODL by ${fmtUSD(r.netVsHodl)} after fees — fees covered impermanent loss.`
      : `LP lost ${fmtUSD(-r.netVsHodl)} vs HODL — fees did not cover impermanent loss.`;
    $('res-meta').textContent =
      `${TOKENS.find((t) => t.id === tokenId)?.pair} · ${POOLS[poolId].label} · fee ${(feeTier * 100).toFixed(2)}% · ` +
      `${r.steps} steps · active ${r.activeSteps}/${r.steps} (${((r.activeSteps / Math.max(1, r.steps)) * 100).toFixed(0)}% in range) · ` +
      `LP ${fmtPct(r.lpReturnPct)} vs HODL ${fmtPct(r.hodlReturnPct)}`;
    drawLine($('chart-price'), [prices], { labels: ['Price (USD)'] });
    drawLine($('chart-lp'), [r.lpSeries, r.hodlSeries], { labels: ['LP value', 'HODL value'] });
    status.textContent = `Done — ${prices.length} price points · ${sourceLabel}`;
  } catch (e) {
    status.textContent = `CoinGecko error (${e.message}). Falling back to demo data — check your key / rate limit.`;
    $('source-demo').checked = true;
    // one automatic fallback run with demo data
    const data = { prices: demoPrices(tokenId, days) };
    const prices = data.prices.map((p) => p.price);
    const result = backtest({ prices, initial, feeTier, tvl, dailyVolume: volume, lower: 1 + lowerPct, upper: 1 + upperPct });
    $('badge').textContent = 'DEMO DATA — sample prices, not live (live fetch failed)';
    $('badge').className = 'badge demo';
    $('res-lp').textContent = fmtUSD(result.finalLp + result.fees);
    $('res-hodl').textContent = fmtUSD(result.finalHodl);
    $('res-il').textContent = fmtPct(result.il);
    $('res-fees').textContent = fmtUSD(result.fees);
    $('res-net').textContent = (result.netVsHodl >= 0 ? '+' : '') + fmtUSD(result.netVsHodl);
    drawLine($('chart-price'), [prices]);
    drawLine($('chart-lp'), [result.lpSeries, result.hodlSeries]);
  } finally { $('run').disabled = false; }
}

function init() {
  // populate selects
  $('token').innerHTML = TOKENS.map((t) => `<option value="${t.id}">${t.symbol} — ${t.name} (${t.pair})</option>`).join('');
  const fillFees = () => {
    $('fee').innerHTML = POOLS[$('pool').value].fees.map((f) => `<option value="${f}">${(f * 100).toFixed(2)}%</option>`).join('');
  };
  $('pool').innerHTML = Object.entries(POOLS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  $('pool').addEventListener('change', fillFees); fillFees();
  $('api-key').value = getApiKey(); $('key-kind').value = getKeyKind();
  $('api-key').addEventListener('change', (e) => setApiKey(e.target.value));
  $('key-kind').addEventListener('change', (e) => setKeyKind(e.target.value));
  $('run').addEventListener('click', runBacktest);
  $('enter-demo').addEventListener('click', () => { document.getElementById('app').scrollIntoView({ behavior: 'smooth' }); $('token').focus(); });
  $('loop-toggle').addEventListener('click', () => {
    loopPlaying = !loopPlaying;
    $('loop-toggle').textContent = loopPlaying ? '⏸ Pause' : '▶ Play';
    loopPlaying ? startLoop() : stopLoop();
  });
  document.querySelectorAll('.loop-dot').forEach((d) => d.addEventListener('click', () => {
    loopIdx = parseInt(d.dataset.i, 10); renderLoopStep();
  }));
  renderLoopStep(); startLoop();
  runBacktest(); // first paint in demo mode
}
document.addEventListener('DOMContentLoaded', init);
