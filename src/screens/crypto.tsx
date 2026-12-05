import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Linking, View } from 'react-native'

import { api, type Coin, type Pool, type PriceList } from '@/lib/api'
import { useKalshi, usePoly } from '@/lib/terminal-api'
import { usdK } from '@/lib/tformat'
import { Spark } from '@/terminal/charts'
import { Screen } from '@/terminal/shell'
import { T } from '@/terminal/theme'
import { Attribution, B, Card, Num, Row, Skeleton, Tabs, Thumb, TitleRow, Txt } from '@/terminal/ui'

const money = (v: number | null) => (v == null ? '—' : v >= 1000 ? `$${v.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : v >= 1 ? `$${v.toFixed(2)}` : `$${v.toPrecision(3)}`)
const chg = (v: number | null) => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%`)
const chgC = (v: number | null) => (v == null || v === 0 ? T.faint : v > 0 ? T.pos : T.neg)

/** Prediction markets that hang on a coin: its name or ticker in the question. */
export function useMarketsOn() {
  const poly = usePoly()
  const kal = useKalshi()
  return useMemo(() => {
    const qs = [
      ...(poly.data ?? []).map((m) => ({ venue: 'polymarket' as const, id: m.id, q: m.question, p: m.probability, v24: m.volume24h })),
      ...(kal.data ?? []).filter((m) => m.yesPct != null).map((m) => ({ venue: 'kalshi' as const, id: m.id, q: m.question, p: (m.yesPct ?? 0) / 100, v24: m.volume24h })),
    ]
    return (c: { name: string; symbol: string }) => {
      const name = new RegExp(`\\b${c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
      const sym = c.symbol.length >= 3 ? new RegExp(`\\b${c.symbol.toUpperCase()}\\b`) : null
      return qs.filter((x) => name.test(x.q) || (sym && sym.test(x.q))).sort((a, b) => b.v24 - a.v24)
    }
  }, [poly.data, kal.data])
}

export function CryptoScreen() {
  const router = useRouter()
  const [list, setList] = useState<PriceList>('top')
  const q = useQuery({ queryKey: ['prices', list], queryFn: () => api.prices(list), staleTime: 60_000, refetchInterval: 60_000 })
  const top = useQuery({ queryKey: ['prices', 'top'], queryFn: () => api.prices('top'), staleTime: 60_000 })
  const on = useMarketsOn()
  const d = q.data
  const btc = top.data?.coins?.find((c) => c.id === 'bitcoin')
  const linked = (top.data?.coins ?? []).map((c) => ({ c, n: on(c).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n)

  const coinRow = (c: Coin, i: number) => {
    const n = on(c).length
    return (
      <Row key={c.id} first={i === 0} onPress={() => router.push({ pathname: '/coin/[id]', params: { id: c.id } })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Num size={12} color={T.faint} style={{ width: 22 }}>{c.rank ?? ''}</Num>
          <Thumb uri={c.image} size={26} round />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt w={500} numberOfLines={1}>{c.name}</Txt>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Num size={12} color={T.faint}>{c.symbol.toUpperCase()}</Num>
              {n ? <Txt size={11} lh={14} color={T.accentInk}>{n} market{n > 1 ? 's' : ''}</Txt> : null}
            </View>
          </View>
          <Spark data={c.spark} />
          <View style={{ alignItems: 'flex-end', minWidth: 84 }}>
            <Num w={500}>{money(c.price)}</Num>
            <Num size={12} color={chgC(c.ch24h)}>{chg(c.ch24h)}</Num>
          </View>
        </View>
      </Row>
    )
  }
  const poolRow = (p: Pool, i: number) => (
    <Row key={p.id} first={i === 0} onPress={() => Linking.openURL(`${p.url}${p.url.includes('?') ? '&' : '?'}utm_source=crada&utm_medium=referral`)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Thumb uri={p.token.image} size={26} round />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt w={500} numberOfLines={1}>{p.name}</Txt>
          <Txt size={12} lh={16} color={T.faint} numberOfLines={1}>{p.dex ?? 'Solana'} · liq {usdK(p.liquidity ?? 0)} · vol {usdK(p.vol24h ?? 0)}</Txt>
        </View>
        <View style={{ alignItems: 'flex-end', minWidth: 84 }}>
          <Num w={500}>{money(p.price)}</Num>
          <Num size={12} color={chgC(p.ch24h)}>{chg(p.ch24h)}</Num>
        </View>
      </View>
    </Row>
  )

  return (
    <Screen crumb="Crypto" onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <TitleRow
        title="Crypto"
        finding={btc ? (
          <>
            Bitcoin is <B>{money(btc.price)}</B>, {(btc.ch24h ?? 0) >= 0 ? 'up' : 'down'} {Math.abs(btc.ch24h ?? 0).toFixed(1)}% today.
            {linked.length ? <> <B>{linked.reduce((s, x) => s + x.n, 0)} prediction markets</B> hang on these coins, most on {linked[0].c.name}.</> : null}
          </>
        ) : 'Live prices from CoinGecko, joined to the markets that depend on them.'}
      />
      <Tabs<PriceList> items={[['top', 'Top 50'], ['solana', 'Solana'], ['trending', 'Trending'], ['movers', 'Movers'], ['onchain', 'On-chain']]} value={list} onChange={setList} />

      {q.isPending ? <Card><Skeleton rows={10} /></Card> : q.isError ? <Card><Txt color={T.muted}>Couldn&apos;t load prices. Pull to retry.</Txt></Card> : list === 'movers' ? (
        <>
          <Card title="Biggest gainers, 24h" meta="Volume over $250K" body={false}><View style={{ height: 8 }} />{(d?.gainers ?? []).map(coinRow)}<View style={{ height: 6 }} /></Card>
          <Card title="Biggest losers, 24h" body={false}><View style={{ height: 8 }} />{(d?.losers ?? []).map(coinRow)}<View style={{ height: 6 }} /></Card>
        </>
      ) : list === 'onchain' ? (
        <Card title="Trending Solana pools" meta="Taps open GeckoTerminal" body={false}><View style={{ height: 8 }} />{(d?.pools ?? []).map(poolRow)}<View style={{ height: 6 }} /></Card>
      ) : (
        <Card title={list === 'top' ? 'By market cap' : list === 'solana' ? 'Solana ecosystem' : 'Trending on CoinGecko'} meta="7d · price · 24h" body={false}>
          <View style={{ height: 8 }} />{(d?.coins ?? []).map(coinRow)}<View style={{ height: 6 }} />
        </Card>
      )}
      <Attribution source={list === 'onchain' ? 'geckoterminal' : 'coingecko'} />
    </Screen>
  )
}
