import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking, View } from 'react-native'

import { api } from '@/lib/api'
import { fairValue, type Asset } from '@/lib/edge'
import { useEdge } from '@/lib/terminal-api'
import { pct, usdK } from '@/lib/tformat'
import { CoinChart } from '@/terminal/charts'
import { Screen } from '@/terminal/shell'
import { T } from '@/terminal/theme'
import { Attribution, B, Card, GapStrip, Kpis, KV, Note, Num, Row, Seg, Skeleton, Thumb, TitleRow, Txt, Venue } from '@/terminal/ui'
import { useMarketsOn } from './crypto'
import { openMarket } from './markets'

const money = (v: number | null | undefined) => (v == null ? '—' : v >= 1000 ? `$${v.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : v >= 1 ? `$${v.toFixed(2)}` : `$${v.toPrecision(3)}`)
const chg = (v: number | null | undefined) => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}%`)
const EDGE_ASSET: Record<string, Asset> = { bitcoin: 'BTC', ethereum: 'ETH', solana: 'SOL' }

export function CoinScreen({ id }: { id: string }) {
  const router = useRouter()
  const [days, setDays] = useState(7)
  const q = useQuery({ queryKey: ['coin', id, days], queryFn: () => api.coin(id, days), staleTime: 60_000, placeholderData: (p) => p })
  const on = useMarketsOn()
  const edge = useEdge()
  const c = q.data?.coin
  const all = c ? on(c) : []
  const markets = all.slice(0, 12)
  const asset = EDGE_ASSET[id]
  const a = asset ? edge.data?.assets[asset] : undefined
  const edges = asset ? (edge.data?.markets ?? []).filter((m) => m.asset === asset && m.edge > 0.01).sort((x, y) => y.edge - x.edge).slice(0, 4) : []

  return (
    <Screen crumb={<Txt numberOfLines={1}><Txt color={T.faint}>Crypto / </Txt><Txt w={600}>{c?.name ?? '…'}</Txt></Txt>} back onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      {!c ? <Skeleton rows={8} /> : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Thumb uri={c.image} size={36} round />
            <View style={{ flex: 1 }}>
              <TitleRow title={c.name} />
              <Num size={12} color={T.faint}>{c.symbol.toUpperCase()}{c.rank ? ` · #${c.rank}` : ''}</Num>
            </View>
          </View>
          <Txt size={15} lh={22} color={T.muted}>
            {c.name} is <B>{money(c.price)}</B>, {(c.ch24h ?? 0) >= 0 ? 'up' : 'down'} {Math.abs(c.ch24h ?? 0).toFixed(1)}% today.
            {all.length ? <> <B>{all.length} prediction market{all.length > 1 ? 's' : ''}</B> ride on it{asset && edges.length ? <>, and Edge flags <B>{edges.length}</B> as mispriced</> : null}.</> : ' No prediction market tracks it yet.'}
          </Txt>

          <Kpis items={[
            { l: 'Price', v: money(c.price), d: chg(c.ch24h) + ' 24h' },
            { l: 'Market cap', v: c.mcap ? usdK(c.mcap) : '—', d: c.rank ? `rank #${c.rank}` : undefined },
            { l: 'Volume, 24h', v: c.vol ? usdK(c.vol) : '—' },
            { l: '7d / 30d', v: chg(c.ch7d), d: `${chg(c.ch30d)} 30d` },
          ]} />

          <Card title="Price" meta={<Seg items={[[1, '1D'], [7, '7D'], [30, '30D'], [365, '1Y']]} value={days} onChange={setDays} />}>
            <View style={{ opacity: q.isFetching && q.isPlaceholderData ? 0.5 : 1 }}>
              <CoinChart series={q.data!.chart} days={days} />
            </View>
            <Attribution />
          </Card>

          {markets.length ? (
            <Card title={`Markets on ${c.name}`} meta="by volume, 24h" body={false}>
              <View style={{ height: 8 }} />
              {markets.map((m, i) => {
                const e = asset ? edge.data?.markets.find((x) => x.ticker === m.id) : undefined
                const f = e && a?.spot && a.vol ? fairValue(e, a.spot, a.vol) : null
                return (
                  <Row key={`${m.venue}-${m.id}`} first={i === 0} onPress={() => openMarket(router, m.venue, m.id)}>
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                      <View style={{ flex: 1 }}>
                        <Txt w={500} numberOfLines={2}>{m.q}</Txt>
                        <View style={{ flexDirection: 'row', gap: 10, marginTop: 3 }}><Venue name={m.venue === 'kalshi' ? 'Kalshi' : 'Polymarket'} /><Num size={12} color={T.faint}>{usdK(m.v24)}</Num></View>
                      </View>
                      <Num w={500} size={16}>{pct(m.p)}</Num>
                    </View>
                    {f != null ? <View style={{ marginTop: 8 }}><GapStrip market={m.p} fair={f} /></View> : null}
                  </Row>
                )
              })}
              <View style={{ height: 6 }} />
            </Card>
          ) : null}

          <Card title="Stats">
            <KV rows={[
              ['24h high', money(c.high24h)],
              ['24h low', money(c.low24h)],
              ['All-time high', money(c.ath)],
              ['Fully diluted value', c.fdv ? usdK(c.fdv) : '—'],
              ['Circulating supply', c.supply ? Math.round(c.supply).toLocaleString() : '—'],
              ...(c.solanaAddress ? [['Solana mint', <Num key="m" size={12} color={T.muted}>{`${c.solanaAddress.slice(0, 6)}…${c.solanaAddress.slice(-6)}`}</Num>] as [string, React.ReactNode]] : []),
            ]} />
          </Card>

          {c.about ? (
            <Card title={`About ${c.name}`}>
              <Txt color={T.muted} numberOfLines={8}>{c.about}</Txt>
              {c.homepage ? <Txt color={T.accentInk} style={{ marginTop: 8 }} onPress={() => Linking.openURL(c.homepage!)}>Website →</Txt> : null}
            </Card>
          ) : null}
          <Note>Market data from CoinGecko. Prediction markets from Polymarket and Kalshi.</Note>
        </>
      )}
    </Screen>
  )
}
