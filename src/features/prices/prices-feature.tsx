import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { FlatList, Linking, Pressable, RefreshControl, Text, View } from 'react-native'

import { Sparkline } from '@/components/sparkline'
import { Attribution, Avatar, Chips, Empty, PURPLE } from '@/components/ui'
import { api, type Coin, type Pool, type PriceList } from '@/lib/api'
import { ago, changeColor, compact, pct, since, usd } from '@/lib/format'

const LISTS: { key: PriceList; label: string; hint: string }[] = [
  { key: 'top', label: 'Top', hint: 'Largest coins by market cap.' },
  { key: 'solana', label: 'Solana', hint: 'Tokens in the Solana ecosystem.' },
  { key: 'onchain', label: 'Long tail', hint: 'Trending Solana pools right now, onchain. New and small tokens: high risk.' },
  { key: 'trending', label: 'Trending', hint: 'Most searched coins on CoinGecko in the last 24 hours.' },
  { key: 'movers', label: 'Movers', hint: 'Biggest 24h gainers and losers in the top 1,000 (thin trading filtered out).' },
]

type Row = { type: 'coin'; coin: Coin } | { type: 'pool'; pool: Pool } | { type: 'head'; title: string }

export function PricesFeature() {
  const [list, setList] = useState<PriceList>('top')
  const q = useQuery({ queryKey: ['prices', list], queryFn: () => api.prices(list), staleTime: 30_000, refetchInterval: 60_000 })
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(t)
  }, [])

  const d = q.data
  const rows: Row[] = !d
    ? []
    : d.pools
      ? d.pools.map((pool) => ({ type: 'pool', pool }))
      : d.gainers
        ? [
            { type: 'head', title: 'Gainers' },
            ...d.gainers.map((coin) => ({ type: 'coin' as const, coin })),
            { type: 'head', title: 'Losers' },
            ...(d.losers ?? []).map((coin) => ({ type: 'coin' as const, coin })),
          ]
        : (d.coins ?? []).map((coin) => ({ type: 'coin', coin }))

  return (
    <FlatList
      className="flex-1 bg-black"
      data={rows}
      keyExtractor={(r, i) => (r.type === 'coin' ? `c-${r.coin.id}-${i}` : r.type === 'pool' ? r.pool.id : `h-${r.title}`)}
      ListHeaderComponent={
        <View className="gap-3 pb-2 pt-2">
          <Chips options={LISTS} value={list} onChange={setList} />
          <Text className="text-xs leading-4 text-neutral-400">{LISTS.find((l) => l.key === list)?.hint}</Text>
          <Attribution attribution={d?.attribution} note={d ? `updated ${since(d.updatedAt, now)}` : undefined} />
        </View>
      }
      ListEmptyComponent={q.isPending ? <Empty text="Loading prices…" /> : <Empty text="Couldn't load prices." onRetry={() => q.refetch()} />}
      renderItem={({ item }) =>
        item.type === 'head' ? (
          <Text className="pb-1 pt-4 text-sm font-semibold text-neutral-300">{item.title}</Text>
        ) : item.type === 'coin' ? (
          <CoinRow coin={item.coin} />
        ) : (
          <PoolRow pool={item.pool} />
        )
      }
      contentContainerClassName="px-4 pb-10"
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={PURPLE} colors={[PURPLE]} />}
    />
  )
}

function CoinRow({ coin }: { coin: Coin }) {
  const router = useRouter()
  return (
    <Pressable onPress={() => router.push({ pathname: '/prices/[id]', params: { id: coin.id } })} className="flex-row items-center gap-3 border-b border-neutral-900 py-3" accessibilityRole="button">
      <Avatar uri={coin.image} label={coin.symbol} />
      <View className="flex-1">
        <Text className="font-semibold text-white" numberOfLines={1}>
          {coin.symbol}
        </Text>
        <Text className="text-xs text-neutral-500" numberOfLines={1}>
          {coin.rank ? `#${coin.rank} · ` : ''}
          {coin.name}
        </Text>
      </View>
      <Sparkline data={coin.spark} />
      <View className="w-24 items-end">
        <Text className="font-semibold text-white" style={{ fontVariant: ['tabular-nums'] }}>
          {usd(coin.price)}
        </Text>
        <Text style={{ color: changeColor(coin.ch24h), fontSize: 12, fontVariant: ['tabular-nums'] }}>{pct(coin.ch24h)}</Text>
      </View>
    </Pressable>
  )
}

function PoolRow({ pool }: { pool: Pool }) {
  return (
    <Pressable onPress={() => Linking.openURL(pool.url)} className="flex-row items-center gap-3 border-b border-neutral-900 py-3" accessibilityRole="link">
      <Avatar uri={pool.token.image} label={pool.token.symbol || pool.name} />
      <View className="flex-1 gap-0.5">
        <Text className="font-semibold text-white" numberOfLines={1}>
          {pool.name}
        </Text>
        <Text className="text-xs text-neutral-500" numberOfLines={1}>
          {[pool.dex, ago(pool.createdAt)].filter(Boolean).join(' · ')}
        </Text>
        <Text className="text-xs text-neutral-500" numberOfLines={1}>
          Vol {compact(pool.vol24h)} · Liq {compact(pool.liquidity)} · FDV {compact(pool.fdv)}
        </Text>
      </View>
      <View className="w-24 items-end">
        <Text className="font-semibold text-white" style={{ fontVariant: ['tabular-nums'] }}>
          {usd(pool.price)}
        </Text>
        <Text style={{ color: changeColor(pool.ch24h), fontSize: 12, fontVariant: ['tabular-nums'] }}>{pct(pool.ch24h, 0)}</Text>
      </View>
    </Pressable>
  )
}
