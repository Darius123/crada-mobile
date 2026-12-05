import { useQuery } from '@tanstack/react-query'

import { API_URL } from './api'
import type { Asset, EdgeMarket } from './edge'

const T = `${API_URL}/api/mobile/t`

async function get<R>(path: string): Promise<R> {
  const res = await fetch(`${T}${path}`, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`Crada returned ${res.status}`)
  return (await res.json()) as R
}

export interface PerpStats { symbol: string; mark: number; oracle: number; change24h: number; fundingAnnualized: number; openInterest: number; dayVolumeUsd: number; url: string }
export type AssetInfo = Record<Asset, { spot: number | null; change24h: number; vol: number | null; perp: PerpStats | null }>
export interface PolyM { id: string; question: string; probability: number; outcomes?: { name: string; probability: number }[]; volume24h: number; category: string; endDate: string; image?: string }
export interface KalM { id: string; question: string; event?: string; category: string; yesPct: number | null; volume24h: number; closeTime: number; image?: string; tradeUrl?: string }
export type SignalKind = 'move' | 'whale' | 'gap' | 'edge'
export interface Signal { id: string; kind: SignalKind; title: string; detail: string; size: number; sizeUnit: 'usd' | 'contracts' | 'pts'; at: number | null; window: string | null; venue: string; href: string; thin: boolean; strength: number }
export interface Pt { t: number; p: number }
export interface Trader { rank: string; proxyWallet: string; userName: string; vol: number; pnl: number; profileImage: string }

export interface PolyDetail { id: string; question: string; probability: number; volume: number; liquidity: number; category: string; endDate: string; description: string; tradeUrl: string; outcomes?: { name: string; probability: number }[] }
export interface PolyBook { bids: [number, number][]; asks: [number, number][]; trades: { t: number; side: string; outcome: string; price: number; usd: number }[]; outcome: string | null }
export interface KalDetail { id: string; question: string; subtitle: string; status: string; result: string | null; yesBid: number | null; yesAsk: number | null; noBid: number | null; noAsk: number | null; volume: number; volume24h: number; openInterest: number; closeTime: number; rulesPrimary: string; eventTicker: string; image: string | null; tradeUrl: string }
export interface KalBook { yes: [number, number][]; no: [number, number][]; trades: { t: string; side: string; yes: number; n: number }[] }
export interface News { title: string; link: string; source: string; minsAgo: number }

const live = { staleTime: 30_000, refetchInterval: 60_000 }

export const useEdge = () => useQuery({ queryKey: ['t', 'edge'], queryFn: () => get<{ assets: AssetInfo; markets: EdgeMarket[]; updatedAt: string }>('/edge'), ...live, refetchInterval: 30_000 })
export const usePoly = () => useQuery({ queryKey: ['t', 'markets'], queryFn: () => get<{ markets: PolyM[] }>('/markets').then((d) => d.markets ?? []), ...live })
export const useKalshi = () => useQuery({ queryKey: ['t', 'kalshi'], queryFn: () => get<{ markets: KalM[] }>('/kalshi').then((d) => d.markets ?? []), ...live })
export const useSignals = () => useQuery({ queryKey: ['t', 'signals'], queryFn: () => get<{ signals: Signal[]; updatedAt: string }>('/signals'), ...live })
export const useSpotHistory = (asset: Asset | null) =>
  useQuery({ queryKey: ['t', 'spot', asset], queryFn: () => get<{ history: Pt[] }>(`/spot-history?asset=${asset}`).then((d) => d.history), enabled: !!asset, staleTime: 600_000 })
export const useLeaderboard = (period: string, orderBy: string) =>
  useQuery({ queryKey: ['t', 'lb', period, orderBy], queryFn: () => get<Trader[]>(`/leaderboard?timePeriod=${period}&orderBy=${orderBy}&limit=50`), staleTime: 300_000 })

export type Venue = 'polymarket' | 'kalshi'
const base = (v: Venue, id: string) => `/${v === 'polymarket' ? 'market' : 'kalshi'}/${encodeURIComponent(id)}`
export const usePolyMarket = (id: string, on: boolean) => useQuery({ queryKey: ['t', 'pm', id], queryFn: () => get<{ market: PolyDetail }>(base('polymarket', id)).then((d) => d.market), enabled: on, staleTime: 60_000 })
export const useKalMarket = (id: string, on: boolean) => useQuery({ queryKey: ['t', 'km', id], queryFn: () => get<KalDetail>(base('kalshi', id)), enabled: on, staleTime: 30_000 })
export const useHistory = (v: Venue, id: string) => useQuery({ queryKey: ['t', 'hist', v, id], queryFn: () => get<{ history: Pt[]; outcome?: string }>(`${base(v, id)}/history`), staleTime: 300_000 })
export const usePolyBook = (id: string, on: boolean) => useQuery({ queryKey: ['t', 'pb', id], queryFn: () => get<PolyBook>(`${base('polymarket', id)}/book`), enabled: on, ...live, refetchInterval: 15_000 })
export const useKalBook = (id: string, on: boolean) => useQuery({ queryKey: ['t', 'kb', id], queryFn: () => get<KalBook>(`${base('kalshi', id)}/book`), enabled: on, ...live, refetchInterval: 15_000 })
export const useNews = (v: Venue, id: string) => useQuery({ queryKey: ['t', 'news', v, id], queryFn: () => get<{ news: News[] }>(`${base(v, id)}/news`).then((d) => d.news ?? []), staleTime: 600_000 })

/** Terminal links ("/market/123", "/kalshi/ABC") to app routes. */
export function routeFor(href: string): { venue: Venue; id: string } | null {
  const m = href.match(/^\/(market|kalshi)\/([^/?#]+)/)
  return m ? { venue: m[1] === 'market' ? 'polymarket' : 'kalshi', id: decodeURIComponent(m[2]) } : null
}

export interface ImpactMove { outcome: string; before: number; after: number; now: number; mentioned: boolean }
export interface ImpactStory { title: string; link: string; source: string; minsAgo: number; at: number; moves: ImpactMove[]; inRange: boolean }
/** Each story with how it moved each outcome: price before it, 24h after, and now. */
export const useImpact = (v: Venue, id: string) =>
  useQuery({ queryKey: ['impact', v, id], queryFn: () => fetch(`${API_URL}/api/mobile/impact/${v}/${encodeURIComponent(id)}`).then((r) => r.json() as Promise<{ stories: ImpactStory[]; binary: boolean }>), staleTime: 300_000 })

export interface MoverCause { kind: 'coin' | 'whale' | 'news' | 'game' | 'flow'; label: string; asset?: Asset; change?: number; headline?: string; source?: string }
export interface Mover { venue: Venue; id: string; q: string; sub?: string; cat: string; img?: string; from: number; now: number; d: number; v24: number; end?: number; thin: boolean; cause: MoverCause }
export const useMovers = () =>
  useQuery({ queryKey: ['movers'], queryFn: async () => { const r = await fetch(`${API_URL}/api/mobile/movers`); if (!r.ok) throw new Error(`Crada returned ${r.status}`); return (await r.json()) as { moves: Mover[]; coins: Record<Asset, number> } }, ...live })

export interface TraderTrade { timestamp: number; side: 'BUY' | 'SELL'; title: string; outcome?: string; price: number; usdcSize: number; size: number; icon?: string; name?: string; slug?: string }
export interface TraderPosition { title: string; outcome?: string; currentSize: number; avgPrice: number; currentPrice: number; currentValue: number; totalPnl: number; percentPnl: number; icon?: string; status?: string }
export const useTrader = (address: string) =>
  useQuery({ queryKey: ['trader', address], queryFn: async () => { const r = await fetch(`${API_URL}/api/mobile/trader/${address}`); if (!r.ok) throw new Error(`Crada returned ${r.status}`); return (await r.json()) as { activity: TraderTrade[]; positions: TraderPosition[] } }, staleTime: 60_000 })
