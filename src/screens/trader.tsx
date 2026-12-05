import { useLocalSearchParams } from 'expo-router'
import { Linking, View } from 'react-native'

import { useTrader } from '@/lib/terminal-api'
import { usdK } from '@/lib/tformat'
import { Screen } from '@/terminal/shell'
import { T } from '@/terminal/theme'
import { Btn, Card, Num, Skeleton, Thumb, TitleRow, Txt } from '@/terminal/ui'
import { FollowButton, TradeLine } from './traders'

const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

export function TraderScreen() {
  const { address, name } = useLocalSearchParams<{ address: string; name?: string }>()
  const q = useTrader(address)
  const trades = (q.data?.activity ?? []).filter((a) => (a as { type?: string }).type === 'TRADE')
  const positions = [...(q.data?.positions ?? [])].filter((p) => p.currentValue > 1).sort((a, b) => b.currentValue - a.currentValue)
  const label = name || trades[0]?.name || shortAddr(address)
  const value = positions.reduce((s, p) => s + p.currentValue, 0)
  const pnl = positions.reduce((s, p) => s + p.totalPnl, 0)

  return (
    <Screen crumb={<Txt numberOfLines={1}><Txt color={T.faint}>Traders / </Txt><Txt w={600}>{label}</Txt></Txt>} back tape={false} onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <TitleRow title={label} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <FollowButton address={address} />
        <Btn label="Polymarket" onPress={() => Linking.openURL(`https://polymarket.com/profile/${address}`)} />
      </View>

      {positions.length ? (
        <View style={{ flexDirection: 'row', gap: 24 }}>
          <View><Txt size={12} color={T.faint}>Open value</Txt><Num w={500} size={20}>{usdK(value)}</Num></View>
          <View><Txt size={12} color={T.faint}>Open P&amp;L</Txt><Num w={500} size={20} color={pnl >= 0 ? T.pos : T.neg}>{pnl >= 0 ? '+' : '−'}{usdK(Math.abs(pnl))}</Num></View>
        </View>
      ) : null}

      <Card title="Open positions" meta={positions.length ? `${positions.length}` : undefined}>
        {q.isPending ? <Skeleton rows={4} /> : positions.length === 0 ? <Txt color={T.muted}>None open.</Txt> : positions.slice(0, 15).map((p, i) => (
          <View key={`${p.title}-${p.outcome}`} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderColor: T.rule }}>
            <Thumb uri={p.icon} size={28} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt numberOfLines={1}>{p.title}</Txt>
              <Num size={12} color={T.faint}>{p.outcome ?? ''} {Math.round(p.avgPrice * 100)}¢ → {Math.round(p.currentPrice * 100)}¢</Num>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Num>{usdK(p.currentValue)}</Num>
              <Num size={12} color={p.totalPnl >= 0 ? T.pos : T.neg}>{p.totalPnl >= 0 ? '+' : '−'}{usdK(Math.abs(p.totalPnl))}</Num>
            </View>
          </View>
        ))}
      </Card>

      <Card title="Recent trades">
        {q.isPending ? <Skeleton rows={5} /> : trades.length === 0 ? <Txt color={T.muted}>No recent trades.</Txt> : trades.slice(0, 20).map((t, i) => <TradeLine key={`${t.timestamp}-${i}`} t={t} first={i === 0} />)}
      </Card>
    </Screen>
  )
}
