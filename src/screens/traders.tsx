import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'

import { useFollows, useToggleFollow } from '@/lib/follows'
import { useLeaderboard, type TraderTrade } from '@/lib/terminal-api'
import { ago, usdK } from '@/lib/tformat'
import { haptic } from '@/terminal/motion'
import { T } from '@/terminal/theme'
import { Card, Num, Row, Skeleton, TextSel, Thumb, Txt } from '@/terminal/ui'

const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`
const money = (n: number) => `${n < 0 ? '−' : '+'}${usdK(Math.abs(n))}`

export function openTrader(router: ReturnType<typeof useRouter>, address: string, name?: string | null) {
  router.push({ pathname: '/trader/[address]', params: { address, ...(name ? { name } : {}) } })
}

/** Follow / Following. Needs a connected wallet; sends you to Wallet otherwise. */
export function FollowButton({ address, compact }: { address: string; compact?: boolean }) {
  const router = useRouter()
  const f = useFollows()
  const toggle = useToggleFollow()
  const on = f.isFollowing(address)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={on ? 'Unfollow trader' : 'Follow trader'}
      hitSlop={8}
      disabled={toggle.isPending}
      onPress={() => {
        if (!f.wallet) return router.navigate('/wallet')
        haptic.select()
        toggle.mutate({ address, on: !on })
      }}
      style={{
        minWidth: compact ? 78 : 120, height: compact ? 30 : 40, paddingHorizontal: 12, borderRadius: 6, alignItems: 'center', justifyContent: 'center',
        backgroundColor: on ? 'transparent' : T.accent, borderWidth: 1, borderColor: on ? T.control : T.accent,
      }}
    >
      <Txt w={600} size={compact ? 12 : 14} color={on ? T.muted : '#fff'}>{on ? 'Following' : 'Follow'}</Txt>
    </Pressable>
  )
}

export function TradeLine({ t, first }: { t: TraderTrade; first?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 9, borderTopWidth: first ? 0 : 1, borderColor: T.rule }}>
      <Thumb uri={t.icon} size={28} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt numberOfLines={1}>{t.title}</Txt>
        <Num size={12} color={T.faint}>
          <Num size={12} color={t.side === 'BUY' ? T.pos : T.neg}>{t.side === 'BUY' ? 'Buy' : 'Sell'}</Num> {t.outcome ?? ''} at {Math.round(t.price * 100)}¢ · {ago(t.timestamp)}
        </Num>
      </View>
      <Num>{usdK(t.usdcSize)}</Num>
    </View>
  )
}

type Period = 'DAY' | 'WEEK' | 'MONTH' | 'ALL'

export function TradersView() {
  const router = useRouter()
  const [period, setPeriod] = useState<Period>('WEEK')
  const lb = useLeaderboard(period, 'PNL')
  const f = useFollows()
  const followed = f.data?.traders ?? []

  return (
    <>
      {f.wallet ? (
        <Card title="Following" meta={f.data ? `${f.data.addresses.length}` : undefined}>
          {f.isPending ? <Skeleton rows={3} /> : f.isError ? (
            <Txt color={T.muted}>{(f.error as Error).message}</Txt>
          ) : followed.length === 0 ? (
            <Txt color={T.muted}>Follow a trader below to see their trades here.</Txt>
          ) : followed.map((x, i) => (
            <Pressable key={x.address} onPress={() => openTrader(router, x.address, x.name)} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: T.rule }}>
              <Txt w={600}>{x.name ?? shortAddr(x.address)}</Txt>
              {x.trades[0] ? <TradeLine t={x.trades[0]} first /> : <Txt size={12} color={T.faint}>No recent trades</Txt>}
            </Pressable>
          ))}
        </Card>
      ) : (
        <Pressable onPress={() => router.navigate('/wallet')} style={{ minHeight: 48, justifyContent: 'center' }}>
          <Txt color={T.muted}>Connect a wallet to follow traders. <Txt w={600} color={T.accentInk}>Connect →</Txt></Txt>
        </Pressable>
      )}

      <Card title="Top traders · Polymarket" body={false}>
        <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
          <TextSel items={[['DAY', 'Day'], ['WEEK', 'Week'], ['MONTH', 'Month'], ['ALL', 'All time']]} value={period} onChange={setPeriod} />
        </View>
        {lb.isPending ? <View style={{ paddingHorizontal: 16 }}><Skeleton rows={8} /></View> : lb.isError ? (
          <Txt color={T.muted} style={{ padding: 16 }}>Couldn’t load. Pull to retry.</Txt>
        ) : (lb.data ?? []).map((t, i) => (
          <Row key={t.proxyWallet} first={i === 0} onPress={() => openTrader(router, t.proxyWallet, t.userName)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Num size={12} color={T.faint} style={{ width: 20 }}>{t.rank}</Num>
              <Thumb uri={t.profileImage || null} size={32} round />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt w={500} numberOfLines={1}>{t.userName || shortAddr(t.proxyWallet)}</Txt>
                <Num size={12} color={T.faint}>
                  <Num size={12} color={t.pnl >= 0 ? T.pos : T.neg}>{money(t.pnl)}</Num> · {usdK(t.vol)} vol
                </Num>
              </View>
              <FollowButton address={t.proxyWallet} compact />
            </View>
          </Row>
        ))}
      </Card>
    </>
  )
}
