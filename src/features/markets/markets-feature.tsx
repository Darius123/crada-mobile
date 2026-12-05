import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Image, Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'

import { Attribution, Avatar, Card, Chips, Empty, FAIR, PURPLE, SectionTitle } from '@/components/ui'
import { api, type Asset, type EdgeMarket, type LandingResponse, type MarketRow, type Signal } from '@/lib/api'
import { changeColor, compact, pct, prob, shortDate, usd } from '@/lib/format'

const ASSET_ID: Record<Asset, string> = { BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana' }

export function useLanding() {
  return useQuery({ queryKey: ['landing'], queryFn: api.landing, staleTime: 60_000, refetchInterval: 120_000 })
}

export function MarketsFeature() {
  const q = useLanding()
  const [cat, setCat] = useState('all')
  const d = q.data

  const cats = useMemo(() => ['all', ...new Set((d?.rows ?? []).map((r) => r.cat))], [d])
  const rows = (d?.rows ?? []).filter((r) => cat === 'all' || r.cat === cat).slice(0, 10)

  return (
    <ScrollView
      className="flex-1 bg-black"
      contentContainerClassName="gap-7 px-4 pb-10 pt-2"
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={PURPLE} colors={[PURPLE]} />}
    >
      <View className="gap-1">
        <Image source={require('../../../assets/images/crada-wordmark.png')} style={{ width: 110, height: 32 }} resizeMode="contain" />
        <Text className="text-sm text-neutral-400">Prediction markets, made easy.</Text>
      </View>

      {q.isPending ? (
        <Empty text="Loading markets…" />
      ) : q.isError || !d ? (
        <Empty text="Couldn't reach Crada. Check your connection." onRetry={() => q.refetch()} />
      ) : (
        <>
          {d.edge ? <SpotStrip assets={d.edge.assets} /> : null}
          {d.edge ? <EdgeSection markets={d.edge.markets} /> : null}
          <MovedSection signals={d.signals.filter((s) => !s.thin).slice(0, 5)} />
          <View className="gap-3">
            <SectionTitle title="Biggest markets" hint="Most traded in the last 24 hours on Polymarket and Kalshi." />
            <Chips options={cats.map((c) => ({ key: c, label: c === 'all' ? 'All' : c[0].toUpperCase() + c.slice(1) }))} value={cat} onChange={setCat} />
            <Card>
              {rows.map((r, i) => (
                <MarketRowView key={`${r.venue}-${r.q}`} r={r} last={i === rows.length - 1} />
              ))}
            </Card>
          </View>
        </>
      )}
    </ScrollView>
  )
}

function SpotStrip({ assets }: { assets: NonNullable<LandingResponse['edge']>['assets'] }) {
  const router = useRouter()
  return (
    <View className="gap-2">
      <View className="flex-row gap-2">
        {(Object.keys(assets) as Asset[]).map((a) => (
          <Pressable key={a} onPress={() => router.push({ pathname: '/prices/[id]', params: { id: ASSET_ID[a] } })} className="flex-1 rounded-xl border border-neutral-800 bg-neutral-950 p-3">
            <Text className="text-xs font-medium text-neutral-400">{a}</Text>
            <Text className="mt-1 text-base font-semibold text-white" style={{ fontVariant: ['tabular-nums'] }}>
              {usd(assets[a].spot)}
            </Text>
            <Text style={{ color: changeColor(assets[a].change24h), fontSize: 12, fontVariant: ['tabular-nums'] }}>{pct(assets[a].change24h)} 24h</Text>
          </Pressable>
        ))}
      </View>
      <Attribution />
    </View>
  )
}

function EdgeSection({ markets }: { markets: EdgeMarket[] }) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <View className="gap-3">
      <SectionTitle
        title="Crada Edge"
        hint="Kalshi's crypto price markets next to Crada's fair odds, worked out from the live CoinGecko price, volatility and time left."
      />
      <Card>
        <View className="flex-row border-b border-neutral-800 px-4 py-2">
          <Text className="flex-1 text-xs text-neutral-500">Market</Text>
          <Text className="w-16 text-right text-xs text-neutral-500">Kalshi</Text>
          <Text className="w-16 text-right text-xs" style={{ color: FAIR }}>
            Crada
          </Text>
        </View>
        {markets.slice(0, 8).map((m, i) => (
          <EdgeRow key={m.ticker} m={m} open={open === m.ticker} onPress={() => setOpen(open === m.ticker ? null : m.ticker)} last={i === Math.min(markets.length, 8) - 1} />
        ))}
      </Card>
    </View>
  )
}

function EdgeRow({ m, open, onPress, last }: { m: EdgeMarket; open: boolean; onPress: () => void; last: boolean }) {
  const gap = m.side && m.edge > 0.02 ? Math.round(m.edge * 100) : 0
  return (
    <Pressable onPress={onPress} className={`px-4 py-3 ${last ? '' : 'border-b border-neutral-900'}`} accessibilityRole="button" accessibilityState={{ expanded: open }}>
      <View className="flex-row items-center">
        <View className="flex-1 gap-0.5 pr-2">
          <Text className="font-medium text-white">
            {m.asset} {m.label.charAt(0).toLowerCase() + m.label.slice(1)}
          </Text>
          <Text className="text-xs text-neutral-500">by {shortDate(m.closeTime)}</Text>
          {gap ? (
            <Text className="text-xs" style={{ color: FAIR }}>
              {m.side?.toUpperCase()} looks {gap} pts cheap
            </Text>
          ) : null}
        </View>
        <Text className="w-16 text-right text-white" style={{ fontVariant: ['tabular-nums'] }}>
          {prob(m.mid)}
        </Text>
        <Text className="w-16 text-right font-semibold" style={{ color: FAIR, fontVariant: ['tabular-nums'] }}>
          {prob(m.fair)}
        </Text>
      </View>
      {open ? (
        <View className="mt-3 gap-2 rounded-xl bg-black p-3">
          <Text className="text-sm leading-5 text-neutral-300">{m.title}</Text>
          <View className="flex-row justify-between">
            <Text className="text-xs text-neutral-400">Buy YES {prob(m.yesAsk)} · Buy NO {prob(m.noAsk)}</Text>
            <Text className="text-xs text-neutral-400">24h vol {compact(m.volume24h, '')}</Text>
          </View>
          <Text className="text-xs leading-4 text-neutral-500">
            {m.asset} is at {usd(m.spot)}. Crada puts the odds at {prob(m.fair)}; Kalshi traders say {prob(m.mid)}.
          </Text>
          <Pressable onPress={() => Linking.openURL(`https://kalshi.com/markets/${m.series.toLowerCase()}`)} className="self-start rounded-full px-4 py-2" style={{ backgroundColor: PURPLE }}>
            <Text className="font-semibold text-white">Open on Kalshi</Text>
          </Pressable>
        </View>
      ) : null}
    </Pressable>
  )
}

function MovedSection({ signals }: { signals: Signal[] }) {
  if (!signals.length) return null
  return (
    <View className="gap-3">
      <SectionTitle title="What moved" hint="The biggest swings in market odds over the last day." />
      <Card>
        {signals.map((s, i) => (
          <View key={s.id} className={`gap-1 px-4 py-3 ${i === signals.length - 1 ? '' : 'border-b border-neutral-900'}`}>
            <Text className="font-medium text-white">{s.title}</Text>
            <Text className="text-xs" style={{ color: /Down/.test(s.detail) ? '#fb7185' : '#34d399' }}>
              {s.detail}
            </Text>
            {s.size ? <Text className="text-xs text-neutral-500">{s.sizeUnit === 'usd' ? compact(s.size) : compact(s.size, '')} traded</Text> : null}
          </View>
        ))}
      </Card>
    </View>
  )
}

function MarketRowView({ r, last }: { r: MarketRow; last: boolean }) {
  return (
    <View className={`flex-row items-center gap-3 px-4 py-3 ${last ? '' : 'border-b border-neutral-900'}`}>
      <Avatar uri={r.img} label={r.q} size={34} />
      <View className="flex-1 gap-0.5">
        <Text className="text-white" numberOfLines={2}>
          {r.q}
        </Text>
        <Text className="text-xs text-neutral-500">
          {r.venue === 'p' ? 'Polymarket' : 'Kalshi'} · {compact(r.v24)} 24h
        </Text>
      </View>
      <View className="items-end">
        <Text className="text-lg font-semibold text-white" style={{ fontVariant: ['tabular-nums'] }}>
          {prob(r.p)}
        </Text>
        <Text className="text-xs text-neutral-500">YES</Text>
      </View>
    </View>
  )
}
