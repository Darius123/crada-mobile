import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { API_URL } from './api'
import type { TraderTrade } from './terminal-api'
import { useCradaWallet } from './wallet'

/** Follows live on Crada's server, keyed by the connected Solana wallet. */
export interface Followed { address: string; name: string | null; trades: TraderTrade[] }

export function useFollows() {
  const { address: wallet } = useCradaWallet()
  const q = useQuery({
    queryKey: ['follows', wallet],
    enabled: !!wallet,
    retry: 1,
    staleTime: 60_000,
    queryFn: async () => {
      const r = await fetch(`${API_URL}/api/mobile/follow?wallet=${wallet}`)
      if (!r.ok) throw new Error(r.status === 503 ? 'Following is offline right now.' : `Crada returned ${r.status}`)
      return (await r.json()) as { addresses: string[]; traders: Followed[] }
    },
  })
  const set = new Set((q.data?.addresses ?? []).map((a) => a.toLowerCase()))
  return { wallet, ...q, isFollowing: (a: string) => set.has(a.toLowerCase()) }
}

export function useToggleFollow() {
  const qc = useQueryClient()
  const { address: wallet } = useCradaWallet()
  return useMutation({
    mutationFn: async ({ address, on }: { address: string; on: boolean }) => {
      if (!wallet) throw new Error('Connect a wallet to follow traders.')
      const r = await fetch(`${API_URL}/api/mobile/follow`, { method: on ? 'POST' : 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ wallet, address }) })
      if (!r.ok) throw new Error(r.status === 503 ? 'Following is offline right now.' : `Crada returned ${r.status}`)
    },
    onMutate: async ({ address, on }) => {
      const k = ['follows', wallet]
      await qc.cancelQueries({ queryKey: k })
      const prev = qc.getQueryData<{ addresses: string[]; traders: Followed[] }>(k)
      if (prev) qc.setQueryData(k, { ...prev, addresses: on ? [...prev.addresses, address.toLowerCase()] : prev.addresses.filter((a) => a.toLowerCase() !== address.toLowerCase()) })
      return { prev }
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(['follows', wallet], ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: ['follows', wallet] }),
  })
}
