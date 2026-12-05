// All data comes from crada.fun. The CoinGecko key lives on that server, never in this app.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://crada.fun').replace(/\/$/, '')

export interface Attribution {
  text: string
  url: string
}

export interface Coin {
  id: string
  symbol: string
  name: string
  image: string | null
  rank: number | null
  price: number | null
  ch1h: number | null
  ch24h: number | null
  ch7d: number | null
  mcap: number | null
  vol: number | null
  spark: number[]
}

export interface Pool {
  id: string
  name: string
  dex: string | null
  url: string
  token: { name: string; symbol: string; image: string | null; address: string | null }
  price: number | null
  ch1h: number | null
  ch24h: number | null
  vol24h: number | null
  liquidity: number | null
  fdv: number | null
  createdAt: string | null
}

export type PriceList = 'top' | 'solana' | 'trending' | 'movers' | 'onchain'

export interface PricesResponse {
  list: PriceList
  coins?: Coin[]
  gainers?: Coin[]
  losers?: Coin[]
  pools?: Pool[]
  attribution: Attribution
  updatedAt: number
}

export interface CoinDetail {
  coin: {
    id: string
    symbol: string
    name: string
    image: string | null
    rank: number | null
    price: number | null
    mcap: number | null
    fdv: number | null
    vol: number | null
    high24h: number | null
    low24h: number | null
    ath: number | null
    athDate: string | null
    ch24h: number | null
    ch7d: number | null
    ch30d: number | null
    supply: number | null
    homepage: string | null
    solanaAddress: string | null
    about: string
  }
  chart: { t: number; p: number }[]
  days: number
  attribution: Attribution
  updatedAt: number
}

export type Asset = 'BTC' | 'ETH' | 'SOL'

export interface EdgeMarket {
  ticker: string
  series: string
  asset: Asset
  kind: 'terminal' | 'touch-up' | 'touch-down'
  title: string
  label: string
  closeTime: number
  spot: number
  fair: number
  yesAsk: number | null
  noAsk: number | null
  mid: number | null
  side: 'yes' | 'no' | null
  edge: number
  volume24h: number
}

export interface Signal {
  id: string
  kind: string
  title: string
  detail: string
  size: number | null
  sizeUnit: string | null
  window: string | null
  venue: string
  thin: boolean
}

export interface MarketRow {
  q: string
  p: number
  v24: number
  cat: string
  venue: 'p' | 'k'
  img?: string
}

export interface LandingResponse {
  rows: MarketRow[]
  edge: {
    assets: Record<Asset, { spot: number | null; change24h: number; vol: number | null }>
    markets: EdgeMarket[]
  } | null
  signals: Signal[]
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`Crada ${path.split('?')[0]} returned ${res.status}`)
  return (await res.json()) as T
}

export const api = {
  landing: () => get<LandingResponse>('/api/landing'),
  prices: (list: PriceList) => get<PricesResponse>(`/api/mobile/prices?list=${list}`),
  coin: (id: string, days: number) => get<CoinDetail>(`/api/mobile/coin/${encodeURIComponent(id)}?days=${days}`),
}
