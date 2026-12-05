/* Crada Edge — fair-value engine for crypto price prediction markets.
 *
 * Prices each market with a zero-drift lognormal model driven by CoinGecko
 * spot + realised volatility, then compares that fair probability with the
 * live DFlow/Kalshi order book to find mispriced sides.
 */

export type Asset = 'BTC' | 'ETH' | 'SOL';
export type EdgeKind = 'terminal' | 'touch-up' | 'touch-down';

export const ASSET_IDS: Record<Asset, string> = { BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana' };

/** DFlow series we can price, and how each one resolves. */
export const EDGE_SERIES: Record<string, { asset: Asset; kind: EdgeKind }> = {
  // Price ON a date (range buckets / above-below at expiry)
  KXBTCY: { asset: 'BTC', kind: 'terminal' },
  KXETHY: { asset: 'ETH', kind: 'terminal' },
  KXSOLD26: { asset: 'SOL', kind: 'terminal' },
  KXSOL26500: { asset: 'SOL', kind: 'terminal' },
  // Price touches a level BY a date
  KXBTCMAXY: { asset: 'BTC', kind: 'touch-up' },
  KXBTCMAX100: { asset: 'BTC', kind: 'touch-up' },
  KXBTCMAX150: { asset: 'BTC', kind: 'touch-up' },
  KXBTC2026200: { asset: 'BTC', kind: 'touch-up' },
  KXBTC2026250: { asset: 'BTC', kind: 'touch-up' },
  KXETHMAXY: { asset: 'ETH', kind: 'touch-up' },
  KXSOLMAXY: { asset: 'SOL', kind: 'touch-up' },
  KXBTCMINY: { asset: 'BTC', kind: 'touch-down' },
  KXETHMINY: { asset: 'ETH', kind: 'touch-down' },
  KXSOLMINY: { asset: 'SOL', kind: 'touch-down' },
};

export interface RawMarket {
  ticker: string;
  eventTicker: string;
  title: string;
  yesSubTitle?: string;
  closeTime: number;
  status: string;
  yesBid?: string | null;
  yesAsk?: string | null;
  noBid?: string | null;
  noAsk?: string | null;
  volume24hFp?: string;
  /** Structured strikes from Kalshi (preferred over text parsing). */
  floorStrike?: number | null;
  capStrike?: number | null;
  strikeType?: string | null;
}

export interface EdgeMarket {
  ticker: string;
  eventTicker: string;
  series: string;
  asset: Asset;
  kind: EdgeKind;
  title: string;
  label: string;
  closeTime: number;
  spot: number;
  vol: number;
  lo: number | null;     // terminal: lower bound (null = open)
  hi: number | null;     // terminal: upper bound (null = open)
  k: number | null;      // touch: barrier level
  fair: number;          // model P(YES)
  yesAsk: number | null;
  noAsk: number | null;
  mid: number | null;    // market P(YES), mid of bid/ask
  side: 'yes' | 'no' | null;
  edge: number;          // best of (fair - yesAsk), ((1-fair) - noAsk); negative = no edge after spread
  volume24h: number;
}

// ── math ──────────────────────────────────────────────────────────────

/** Standard normal CDF (Abramowitz & Stegun 26.2.17, |err| < 7.5e-8). */
export function normCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804014327 * Math.exp((-x * x) / 2);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x > 0 ? 1 - p : p;
}

/** P(S_T > K) for a driftless (martingale) lognormal price. */
export function probAbove(S: number, K: number, vol: number, T: number): number {
  if (T <= 0) return S > K ? 1 : 0;
  const sd = vol * Math.sqrt(T);
  return normCdf((Math.log(S / K) - (sd * sd) / 2) / sd);
}

/** P(max_{t≤T} S_t ≥ K), K > S. Reflection principle with log-drift −σ²/2. */
export function probTouchUp(S: number, K: number, vol: number, T: number): number {
  if (S >= K) return 1;
  if (T <= 0) return 0;
  const sd = vol * Math.sqrt(T);
  const nu = (-vol * vol) / 2;
  const b = Math.log(K / S);
  return normCdf((nu * T - b) / sd) + (S / K) * normCdf((-b - nu * T) / sd);
}

/** P(min_{t≤T} S_t ≤ K), K < S. */
export function probTouchDown(S: number, K: number, vol: number, T: number): number {
  if (S <= K) return 1;
  if (T <= 0) return 0;
  const sd = vol * Math.sqrt(T);
  const nu = (-vol * vol) / 2;
  const b = Math.log(S / K);
  // Mirror of touch-up: Y = −log(S_t/S) has drift +σ²/2 and must reach b.
  return normCdf((-nu * T - b) / sd) + (S / K) * normCdf((nu * T - b) / sd);
}

// ── strike parsing ────────────────────────────────────────────────────

const num = (s: string) => parseFloat(s.replace(/[$,\s]/g, ''));
/** Kalshi writes upper bounds as 54,999.99 — round up to the clean boundary. */
const upper = (s: string) => {
  const n = num(s);
  return /\.99$/.test(s.trim()) ? Math.round(n + 0.01) : n;
};

/** 54999.99 → 55000; leaves clean numbers alone. */
const clean = (n: number) => (Math.abs(n * 100 - Math.round(n) * 100 + 1) < 1e-6 ? Math.round(n) : n);

export function parseTerminal(m: RawMarket): { lo: number | null; hi: number | null } | null {
  const st = m.strikeType ?? '';
  if (st === 'between' && m.floorStrike != null && m.capStrike != null) return { lo: clean(m.floorStrike), hi: clean(m.capStrike) };
  if (st.startsWith('greater') && m.floorStrike != null) return { lo: clean(m.floorStrike), hi: null };
  if (st.startsWith('less') && m.capStrike != null) return { lo: null, hi: clean(m.capStrike) };
  const sub = (m.yesSubTitle ?? '').trim();
  let r = sub.match(/^\$?([\d,]+(?:\.\d+)?)\s+to\s+\$?([\d,]+(?:\.\d+)?)$/i);
  if (r) return { lo: num(r[1]), hi: upper(r[2]) };
  r = sub.match(/^\$?([\d,]+(?:\.\d+)?)\s+or\s+above$/i) ?? sub.match(/^above\s+\$?([\d,]+(?:\.\d+)?)$/i);
  if (r) return { lo: upper(r[1]), hi: null };
  r = sub.match(/^\$?([\d,]+(?:\.\d+)?)\s+or\s+below$/i) ?? sub.match(/^below\s+\$?([\d,]+(?:\.\d+)?)$/i);
  if (r) return { lo: null, hi: upper(r[1]) };
  r = m.title.match(/\babove\s+\$([\d,]+(?:\.\d+)?)/i);
  if (r) return { lo: upper(r[1]), hi: null };
  r = m.title.match(/\bbelow\s+\$([\d,]+(?:\.\d+)?)/i);
  if (r) return { lo: null, hi: upper(r[1]) };
  return null;
}

export function parseTouch(m: RawMarket): number | null {
  const k = m.floorStrike ?? m.capStrike;
  if (k != null) return clean(k);
  const r = (m.yesSubTitle ?? '').match(/\$([\d,]+(?:\.\d+)?)/) ?? m.title.match(/\$([\d,]+(?:\.\d+)?)/);
  return r ? upper(r[1]) : null;
}

// ── pricing ───────────────────────────────────────────────────────────

const f = (v?: string | null) => (v == null || v === '' ? null : parseFloat(v));

export function priceMarket(
  m: RawMarket,
  series: string,
  spot: number,
  vol: number,
  now = Date.now() / 1000,
): EdgeMarket | null {
  const cfg = EDGE_SERIES[series];
  if (!cfg) return null;
  const fmt = (n: number) => '$' + n.toLocaleString('en-US', { maximumFractionDigits: n < 10 ? 2 : 0 });

  let lo: number | null = null, hi: number | null = null, k: number | null = null;
  let label: string;
  if (cfg.kind === 'terminal') {
    const s = parseTerminal(m);
    if (!s) return null;
    ({ lo, hi } = s);
    label = lo != null && hi != null ? `${fmt(lo)} – ${fmt(hi)}` : lo != null ? `≥ ${fmt(lo)}` : `< ${fmt(hi!)}`;
  } else {
    k = parseTouch(m);
    if (!k) return null;
    label = cfg.kind === 'touch-up' ? `Hits ${fmt(k)}` : `Dips to ${fmt(k)}`;
  }

  const yesAsk = f(m.yesAsk), noAsk = f(m.noAsk), yesBid = f(m.yesBid);
  const mid = yesBid != null && yesAsk != null ? (yesBid + yesAsk) / 2 : yesAsk;
  const fair = fairValue({ kind: cfg.kind, lo, hi, k, closeTime: m.closeTime }, spot, vol, now);
  const { side, edge } = bestEdge(fair, yesAsk, noAsk);

  return {
    ticker: m.ticker,
    eventTicker: m.eventTicker,
    series,
    asset: cfg.asset,
    kind: cfg.kind,
    title: m.title.replace(/\s+/g, ' ').trim(),
    label,
    closeTime: m.closeTime,
    spot,
    vol,
    lo,
    hi,
    k,
    fair,
    yesAsk,
    noAsk,
    mid,
    side,
    edge,
    volume24h: m.volume24hFp ? parseFloat(m.volume24hFp) : 0,
  };
}

/** Model P(YES). Pure — safe to call client-side for live vol re-pricing. */
export function fairValue(
  m: Pick<EdgeMarket, 'kind' | 'lo' | 'hi' | 'k' | 'closeTime'>,
  spot: number,
  vol: number,
  now = Date.now() / 1000,
): number {
  const T = Math.max(0, (m.closeTime - now) / (365 * 86400));
  let p: number;
  if (m.kind === 'terminal') {
    const pLo = m.lo == null ? 1 : probAbove(spot, m.lo, vol, T);
    const pHi = m.hi == null ? 0 : probAbove(spot, m.hi, vol, T);
    p = pLo - pHi;
  } else if (m.kind === 'touch-up') {
    p = probTouchUp(spot, m.k!, vol, T);
  } else {
    p = probTouchDown(spot, m.k!, vol, T);
  }
  return Math.min(0.999, Math.max(0.001, p));
}

/**
 * Delta hedge for a prediction-market position, sized for a perp.
 * Buying `stake` USDC of `side` at its ask gives N = stake / ask contracts paying $1 each.
 * Position delta = N · ∂P(side)/∂S; the hedge is the opposite perp position in the underlying.
 */
export function hedgeFor(
  m: Pick<EdgeMarket, 'kind' | 'lo' | 'hi' | 'k' | 'closeTime' | 'yesAsk' | 'noAsk'>,
  side: 'yes' | 'no',
  stake: number,
  spot: number,
  vol: number,
): { direction: 'long' | 'short'; units: number; notional: number } | null {
  const ask = side === 'yes' ? m.yesAsk : m.noAsk;
  if (!ask || ask <= 0 || ask >= 1) return null;
  const h = 0.005;
  const dYes = (fairValue(m, spot * (1 + h), vol) - fairValue(m, spot * (1 - h), vol)) / (2 * spot * h);
  const delta = (stake / ask) * (side === 'yes' ? dYes : -dYes); // $ P&L per $1 move in the underlying
  if (!isFinite(delta) || Math.abs(delta) < 1e-12) return null;
  return {
    direction: delta > 0 ? 'short' : 'long',
    units: Math.abs(delta),
    notional: Math.abs(delta) * spot,
  };
}

/** Best tradable side after crossing the spread: edge = fair − ask (YES) or (1 − fair) − ask (NO). */
export function bestEdge(fair: number, yesAsk: number | null, noAsk: number | null): { side: 'yes' | 'no' | null; edge: number } {
  const yesEdge = yesAsk != null && yesAsk > 0 && yesAsk < 1 ? fair - yesAsk : -Infinity;
  const noEdge = noAsk != null && noAsk > 0 && noAsk < 1 ? (1 - fair) - noAsk : -Infinity;
  const best = Math.max(yesEdge, noEdge);
  if (best === -Infinity) return { side: null, edge: 0 };
  return { side: yesEdge >= noEdge ? 'yes' : 'no', edge: best };
}
