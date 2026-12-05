import { useQuery } from '@tanstack/react-query'
import { Stack } from 'expo-router'
import { useState } from 'react'
import { Linking, Pressable, RefreshControl, ScrollView, Text, useWindowDimensions, View } from 'react-native'

import { PriceChart } from '@/components/price-chart'
import { Attribution, Avatar, Card, Chips, Empty, FAIR, PURPLE, SectionTitle } from '@/components/ui'
import { useLanding } from '@/features/markets/markets-feature'
import { api, type Asset } from '@/lib/api'
import { changeColor, compact, pct, prob, shortDate, usd } from '@/lib/format'

const RANGES = [
  { key: '1', label: '1D' },
  { key: '7', label: '1W' },
  { key: '30', label: '1M' },
  { key: '365', label: '1Y' },
] as const
type Range = (typeof RANGES)[number]['key']

const EDGE_ASSET: Record<string, Asset> = { bitcoin: 'BTC', ethereum: 'ETH', solana: 'SOL' }

export function CoinFeature({ id }: { id: string }) {
  const [range, setRange] = useState<Range>('7')
  const q = useQuery({ queryKey: ['coin', id, range], queryFn: () => api.coin(id, Number(range)), staleTime: 30_000, placeholderData: (prev) => prev })
  const { width } = useWindowDimensions()
  const landing = useLanding()
  const asset = EDGE_ASSET[id]
  const related = asset ? (landing.data?.edge?.markets ?? []).filter((m) => m.asset === asset).slice(0, 5) : []
  const c = q.data?.coin
  const first = q.data?.chart[0]?.p
  const last = q.data?.chart[q.data.chart.length - 1]?.p
  const rangeChange = first && last ? ((last - first) / first) * 100 : null

  return (
    <>
      <Stack.Screen options={{ title: c ? c.symbol : '' }} />
      <ScrollView
        className="flex-1 bg-black"
        contentContainerClassName="gap-6 px-4 pb-10 pt-2"
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={PURPLE} colors={[PURPLE]} />}
      >
        {!c ? (
          q.isError ? <Empty text="Couldn't load this coin." onRetry={() => q.refetch()} /> : <Empty text="Loading…" />
        ) : (
          <>
            <View className="flex-row items-center gap-3">
              <Avatar uri={c.image} label={c.symbol} size={44} />
              <View className="flex-1">
                <Text className="text-xl font-semibold text-white">{c.name}</Text>
                <Text className="text-xs text-neutral-500">
                  {c.symbol}
                  {c.rank ? ` · #${c.rank} by market cap` : ''}
                </Text>
              </View>
            </View>
            <View className="gap-1">
              <Text className="text-4xl font-bold text-white" style={{ fontVariant: ['tabular-nums'] }}>
                {usd(c.price)}
              </Text>
              <Text style={{ color: changeColor(rangeChange), fontVariant: ['tabular-nums'] }}>
                {pct(rangeChange, 2)} <Text className="text-neutral-500">past {RANGES.find((r) => r.key === range)?.label}</Text>
              </Text>
            </View>
            <View className="gap-3">
              <PriceChart points={q.data?.chart ?? []} width={width - 32} />
              <Chips options={[...RANGES]} value={range} onChange={setRange} />
              <Attribution attribution={q.data?.attribution} />
            </View>

            {related.length ? (
              <View className="gap-3">
                <SectionTitle title={`${asset} prediction markets`} hint="Kalshi odds next to Crada's fair odds." />
                <Card>
                  {related.map((m, i) => (
                    <View key={m.ticker} className={`flex-row items-center px-4 py-3 ${i === related.length - 1 ? '' : 'border-b border-neutral-900'}`}>
                      <View className="flex-1">
                        <Text className="text-white">{m.label}</Text>
                        <Text className="text-xs text-neutral-500">by {shortDate(m.closeTime)}</Text>
                      </View>
                      <Text className="w-14 text-right text-white">{prob(m.mid)}</Text>
                      <Text className="w-14 text-right font-semibold" style={{ color: FAIR }}>
                        {prob(m.fair)}
                      </Text>
                    </View>
                  ))}
                </Card>
              </View>
            ) : null}

            <View className="gap-3">
              <SectionTitle title="Stats" />
              <Card className="flex-row flex-wrap px-2 py-2">
                {(
                  [
                    ['Market cap', compact(c.mcap)],
                    ['24h volume', compact(c.vol)],
                    ['Fully diluted', compact(c.fdv)],
                    ['Supply', compact(c.supply, '')],
                    ['24h high', usd(c.high24h)],
                    ['24h low', usd(c.low24h)],
                    ['All-time high', usd(c.ath)],
                    ['30d change', pct(c.ch30d)],
                  ] as const
                ).map(([k, v]) => (
                  <View key={k} className="w-1/2 gap-0.5 p-2">
                    <Text className="text-xs text-neutral-500">{k}</Text>
                    <Text className="font-semibold text-white" style={{ fontVariant: ['tabular-nums'] }}>
                      {v}
                    </Text>
                  </View>
                ))}
              </Card>
            </View>

            {c.about ? (
              <View className="gap-2">
                <SectionTitle title={`About ${c.name}`} />
                <Text className="leading-5 text-neutral-300">{c.about}</Text>
              </View>
            ) : null}

            <View className="flex-row flex-wrap gap-2">
              {c.homepage ? <LinkPill label="Website" url={c.homepage} /> : null}
              {c.solanaAddress ? <LinkPill label="View on Solscan" url={`https://solscan.io/token/${c.solanaAddress}`} /> : null}
              <LinkPill label="CoinGecko" url={`https://www.coingecko.com/en/coins/${c.id}`} />
            </View>
          </>
        )}
      </ScrollView>
    </>
  )
}

function LinkPill({ label, url }: { label: string; url: string }) {
  return (
    <Pressable onPress={() => Linking.openURL(url)} className="rounded-full border border-neutral-700 px-4 py-2" accessibilityRole="link">
      <Text className="text-white">{label} ↗</Text>
    </Pressable>
  )
}
