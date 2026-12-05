import { useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { View } from 'react-native'

import { routeFor, useSignals, type Signal, type SignalKind } from '@/lib/terminal-api'
import { usd } from '@/lib/tformat'
import { Screen } from '@/terminal/shell'
import { T } from '@/terminal/theme'
import { Card, Delta, Num, Row, Skeleton, StatTile, Txt } from '@/terminal/ui'
import { openMarket } from './markets'

const LABEL: Record<SignalKind, string> = { move: 'Big move', whale: 'Large trade', gap: 'Venue gap', edge: 'Edge' }

export function Kind({ k, bare }: { k: SignalKind; bare?: boolean }) {
  const dot = k === 'move' ? { backgroundColor: T.accent } : k === 'whale' ? { backgroundColor: T.text } : k === 'gap' ? { borderWidth: 1.5, borderColor: T.accentInk } : { backgroundColor: T.pos }
  if (bare) return <View style={[{ width: 8, height: 8, borderRadius: 4 }, dot]} />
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
  const [tab, setTab] = useState<'all' | SignalKind>('all')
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

  const tiles: ['all' | SignalKind, string][] = [['move', 'Big moves'], ['whale', 'Large trades'], ['gap', 'Venue gaps'], ['edge', 'Edges']]
  const pick = (k: 'all' | SignalKind) => setTab((t) => (t === k ? 'all' : k))
  const big = (s: Signal) => {
    const m = s.detail.match(/(Up|Down) (\d+) points?/)
    if (s.kind === 'move' && m) return <Delta v={(m[1] === 'Up' ? 1 : -1) * +m[2]} size={13} />
    if (s.kind === 'edge' || s.kind === 'gap') return <Num w={500} size={15} color={s.kind === 'edge' ? T.pos : T.accentInk}>{s.size.toFixed(1)}<Num size={11} color={T.faint}> pts</Num></Num>
    return <Num w={500} size={15}>{size(s)}</Num>
  }

  return (
    <Screen crumb="Signals" onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Txt w={700} size={26} lh={32} style={{ letterSpacing: -0.6, flex: 1 }}>Signals</Txt>
        {q.data ? <Num size={12} color={T.faint}>{signals?.length ?? 0} live</Num> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {tiles.map(([k, l]) => (
          <View key={k} style={{ width: '47.5%' }}>
            <StatTile label={l} value={signals ? String(counts[k] ?? 0) : '–'} on={tab === k} onPress={() => pick(k)} dot={<Kind k={k as SignalKind} bare />} />
          </View>
        ))}
      </View>

      <Card body={false}>
        {q.isError ? <Txt color={T.muted} style={{ padding: 16 }}>Couldn&apos;t load signals. Pull to retry.</Txt> : null}
        {q.isPending ? <View style={{ padding: 16 }}><Skeleton rows={8} /></View> : list.length === 0 ? <Txt color={T.muted} style={{ padding: 16 }}>Nothing here right now.</Txt> : list.map((s, i) => {
          const r = routeFor(s.href)
          return (
            <Row key={s.id} first={i === 0} onPress={r ? () => openMarket(router, r.venue, r.id) : undefined}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Kind k={s.kind} bare />
                <View style={{ flex: 1 }}>
                  <Txt w={500} numberOfLines={2}>{s.title}</Txt>
                  <Txt size={12} lh={16} color={T.faint} numberOfLines={1}>{s.venue} · {when(s)}{s.thin ? ' · thin' : ''}</Txt>
                </View>
                {big(s)}
              </View>
            </Row>
          )
        })}
        <View style={{ height: 6 }} />
      </Card>
    </Screen>
  )
}
