import { getBase64Decoder, getBase64Encoder } from '@solana/kit'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { API_URL } from './api'
import { useCradaWallet } from './wallet'

/** Crada's own pm-AMM prediction markets on Solana devnet, traded with this phone's wallet. */
export interface PmMarket {
  address: string; name: string; rule: string; endTs: number; price: number; fair: number | null; edge: number | null
  liquidity: number; resolved: boolean; winner: 'yes' | 'no' | null; kalshi: { ticker: string; mid: number | null } | null; hit: boolean
  spec: { asset: 'BTC' | 'ETH' | 'SOL' }
}
export interface PmWallet { sol: number; usdc: number; positions: { market: string; yes: number; no: number }[] }
export type TradeAction = { kind: 'buy'; side: 'yes' | 'no'; usdc: number } | { kind: 'sell'; side: 'yes' | 'no'; shares: number } | { kind: 'claim' }

const B = `${API_URL}/api/mobile/pmamm`
async function post<R>(path: string, body: unknown): Promise<R> {
  const r = await fetch(`${B}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const j = (await r.json().catch(() => ({}))) as R & { error?: string }
  if (!r.ok || j.error) throw new Error(j.error ?? `Crada returned ${r.status}`)
  return j
}

export function usePmMarkets() {
  const { address } = useCradaWallet()
  return useQuery({
    queryKey: ['pmamm', address],
    staleTime: 15_000,
    refetchInterval: 30_000,
    queryFn: async () => {
      const r = await fetch(`${B}${address ? `?wallet=${address}` : ''}`)
      if (!r.ok) throw new Error(`Crada returned ${r.status}`)
      return (await r.json()) as { markets: PmMarket[]; cluster: string; wallet: PmWallet | null }
    },
  })
}

export function useFund() {
  const qc = useQueryClient()
  const { address } = useCradaWallet()
  return useMutation({
    mutationFn: () => post<{ usdc: { funded: boolean; reason?: string }; balances: { sol: number; usdc: number } }>('/fund', { wallet: address }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['pmamm'] }),
  })
}

/** Build on Crada's server → sign on this phone (Seed Vault / wallet app) → submit to devnet. */
export function useTrade() {
  const qc = useQueryClient()
  const w = useCradaWallet()
  return useMutation({
    mutationFn: async ({ market, action }: { market: string; action: TradeAction }) => {
      if (!w.address) throw new Error('Connect a wallet first.')
      const built = await post<{ tx: string; quote: { out: number } | null }>('/tx', { wallet: w.address, market, action })
      const signed = await w.signTx(new Uint8Array(getBase64Encoder().encode(built.tx)))
      const { signature } = await post<{ signature: string }>('/send', { tx: getBase64Decoder().decode(signed) })
      return { signature, out: built.quote?.out ?? null }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['pmamm'] })
      qc.invalidateQueries({ queryKey: ['pmquote'] })
    },
  })
}

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`

export function useQuote(market: string, side: 'yes' | 'no', usdc: number) {
  return useQuery({
    queryKey: ['pmquote', market, side, usdc],
    staleTime: 10_000,
    refetchInterval: 20_000,
    queryFn: async () => {
      const r = await fetch(`${B}/quote?market=${market}&side=${side}&kind=buy&amount=${usdc}`)
      const j = (await r.json()) as { out?: number; error?: string }
      if (!r.ok || j.out == null) throw new Error(j.error ?? 'no quote')
      return j.out
    },
  })
}
