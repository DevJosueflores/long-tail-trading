# Long Tail Trading — Solana LP Planner & DEX Backtester

> **Long Tail Hackathon (Superteam × CoinGecko) — Trading track**
> Submission deadline: **2026-12-15 23:59 UTC**
> Live demo: **https://devjosueflores.github.io/long-tail-trading/** (GitHub Pages — enable on publish)

Plan LP positions on Solana (Raydium / Orca / Meteora) and backtest them
against CoinGecko price history — before you deposit a cent. See impermanent
loss, fees earned, and LP vs HODL, with a concentrated-liquidity price range.

## Live demo loop

![Live demo loop](assets/demo.gif)

*Animated preview of the live demo loop in the app (4 steps, loops forever).*

## Preview — real backtest, live CoinGecko data

![Backtest preview — SOL/USDC on Orca, 90 days, live CoinGecko data](assets/preview.png)

*SOL/USDC · Orca Whirlpools (CLMM) · fee 0.30% · 90 days · $1,000 deposit · range −20% / +25%.
Live CoinGecko data (SOL $103.36 → $60.25): LP $617.31 + $96.00 fees vs HODL $791.45,
impermanent loss −3.53%, net −$78.15 — fees did not cover the loss. Preview generated
from the app's own backtest math; run it yourself in the live demo. Not financial advice.*

---

## 🇧🇷 PT-BR — O que é

**Long Tail Trading** é um planejador de posições de liquidez (LP) e
backtester para pools DEX de Solana. Você escolhe um token e uma pool
(Raydium, Orca ou Meteora), define o valor, a faixa de preço (liquidez
concentrada) e o período — e o app replays o histórico de preços da
CoinGecko mostrando:

- **Impermanent loss (IL)** vs. segurar os tokens (HODL)
- **Taxas (fees) ganhas** — só enquanto o preço está dentro da faixa
- **LP vs HODL** ao longo do tempo, em gráfico, e o **resultado líquido**

### Funcionalidades

- Seletor de token Solana: SOL, USDC, BONK, JUP, RAY, ORCA
- Pools: Raydium CPMM, Orca Whirlpools (CLMM), Meteora DLMM
- Faixa de liquidez concentrada simplificada (ex.: −20% / +25%)
- Histórico de preços via **CoinGecko API** (`/coins/{id}/market_chart`)
- **Modo demo**: sem chave e sem internet, o app funciona com dados de
  exemplo claramente marcados como `DEMO DATA — sample prices, not live`
- Gráficos desenhados em canvas (sem CDN de charts — funciona offline)
- Loop de demonstração animado no topo (play/pausa + "Enter live demo")
- Testes unitários da matemática do backtest (`npm test`)

### Como rodar

```bash
# opção 1 — só abrir o arquivo
open src/index.html

# opção 2 — servir localmente (recomendado)
npm run serve   # http://localhost:8000
# ou: python3 -m http.server 8000 --directory src
```

Sem build, sem backend, sem framework.

### Chave da CoinGecko (opcional)

O endpoint público funciona **sem chave** (com limite de requisições menor).
Com uma chave gratuita o limite é maior:

1. Crie/conta em https://www.coingecko.com/en/api → **Get a free Demo API key**
2. Cole a chave no campo "CoinGecko API key" dentro do app (abaixo de "Price data source")
3. Escolha **Demo key** (ou Pro, se for o caso) e mude a fonte para **Live**

A chave fica só no `localStorage` do seu navegador — nunca é enviada para
nenhum servidor nosso (não há servidor) nem commitada. Respostas são
cacheadas por 10 min; em caso de 429 respeitamos o `Retry-After` (máx. 2
tentativas) e caímos para o modo demo com aviso visível.

### Testes

```bash
npm test   # node --test, sem dependências — 20 testes de matemática
```

---

## 🇬🇧 EN — What it is

**Long Tail Trading** is an LP position planner and DEX backtester for
Solana pools. Pick a token and a pool (Raydium, Orca or Meteora), set your
deposit, concentrated-liquidity price range and date range — the app replays
CoinGecko price history and shows impermanent loss vs HODL, fees earned
(only while in range), and the net LP vs HODL outcome over time.

Features, run instructions, CoinGecko key setup and tests are the same as
above (see PT-BR section — the app UI itself is in English).

### Architecture & math

- `docs/architecture.md` — structure, data flow, CoinGecko client, caching/429 handling
- `docs/backtest-math.md` — formulas: IL, CPMM & concentrated LP value, fees, net vs HODL, plus stated simplifications

### Project structure

```
src/index.html  src/css/style.css  src/js/{app,math,coingecko,demo-data}.js
docs/{architecture,backtest-math}.md   tests/math.test.js   package.json
```

---

## Disclaimer / Aviso legal

**Not financial advice / Não é recomendação financeira.** Backtests use past
prices and simplified fee/volume assumptions (flat daily volume & TVL,
constant pool share, no slippage/gas, Meteora DLMM modelled as a single
concentrated range). They do not predict future returns. Do your own research
before providing liquidity — you can lose money, including through
impermanent loss.
