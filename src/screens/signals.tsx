import { useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { View } from 'react-native'

import { routeFor, useSignals, type Signal, type SignalKind } from '@/lib/terminal-api'
import { usd } from '@/lib/tformat'
import { Screen } from '@/terminal/shell'
import { T } from '@/terminal/theme'
import { Card, Num, Row, Skeleton, Tabs, Txt } from '@/terminal/ui'
import { brief, openMarket } from './markets'
import { TradersView } from './traders'

const LABEL: Record<SignalKind, string> = { move: 'Big move', whale: 'Large trade', gap: 'Venue gap', edge: 'Edge' }

export function Kind({ k }: { k: SignalKind }) {
  const dot = k === 'move' ? { backgroundColor: T.accent } : k === 'whale' ? { backgroundColor: T.text } : k === 'gap' ? { borderWidth: 1.5, borderColor: T.accentInk } : { backgroundColor: T.pos }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={[{ width: 8, height: 8, borderRadius: 4 }, dot]} />
      <Txt size={12} color={T.muted}>{LABEL[k]}</Txt>
    </View>
  )
}

const ago = (t: number) => {
  const m = Math.max(0, Math.round((Date.now() / 1000 - t) / 60))
  return m < 60 ? `${m}m ago` : m < 2880 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`
}

export function SignalsScreen() {
  const router = useRouter()
  const q = useSignals()
  const [tab, setTab] = useState<'all' | SignalKind | 'traders'>('all')
  const signals = q.data?.signals
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: signals?.length ?? 0 }
    signals?.forEach((s) => { c[s.kind] = (c[s.kind] ?? 0) + 1 })
    return c
  }, [signals])
  const list = (signals ?? []).filter((s) => tab === 'all' || s.kind === tab)

  const size = (s: Signal) =>
    s.sizeUnit === 'usd' ? usd(s.size) : s.sizeUnit === 'contracts' ? `${Math.round(s.size).toLocaleString()} ct` : `${s.size.toFixed(1)} pts`
  const when = (s: Signal) => (s.at ? ago(s.at) : s.window === '24h' ? '24h' : 'now')

  return (
    <Screen crumb="Signals" onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Txt w={700} size={26} lh={32} style={{ letterSpacing: -0.6 }}>Signals</Txt>
        {signals ? <Num size={12} color={T.faint}>{signals.length} live</Num> : null}
      </View>
      <Tabs<'all' | SignalKind | 'traders'> items={[['all', 'All'], ['traders', 'Traders'], ['move', 'Big moves'], ['whale', 'Large trades'], ['gap', 'Venue gaps'], ['edge', 'Edges']]} value={tab} onChange={setTab} counts={signals ? counts : undefined} />

      {tab === 'traders' ? <TradersView /> : (
      <Card title="Live feed" body={false}>
        <View style={{ height: 8 }} />
        {q.isError ? <Txt color={T.muted} style={{ padding: 16 }}>Couldn’t load. Pull to retry.</Txt> : null}
        {q.isPending ? <View style={{ paddingHorizontal: 16 }}><Skeleton rows={8} /></View> : list.length === 0 ? <Txt color={T.muted} style={{ padding: 16 }}>Nothing here right now.</Txt> : list.map((s, i) => {
          const r = routeFor(s.href)
          const b = brief(s)
          return (
            <Row key={s.id} first={i === 0} onPress={r ? () => openMarket(router, r.venue, r.id) : undefined}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <Kind k={s.kind} />
                <Txt size={12} color={T.faint}>{when(s)}</Txt>
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Txt w={500} numberOfLines={2}>{s.title}</Txt>
                  <Num size={12} color={T.faint}>{b.text}{s.thin ? '  · thin' : ''}</Num>
                </View>
                <Num style={{ textAlign: 'right' }} color={b.up == null ? T.text : b.up ? T.pos : T.neg}>{s.kind === 'whale' ? size(s) : b.value ?? size(s)}</Num>
              </View>
            </Row>
          )
        })}
        <View style={{ height: 6 }} />
      </Card>
      )}
    </Screen>
  )
}
