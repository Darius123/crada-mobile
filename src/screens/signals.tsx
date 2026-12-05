import { useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { View } from 'react-native'

import { routeFor, useSignals, type Signal, type SignalKind } from '@/lib/terminal-api'
import { usd } from '@/lib/tformat'
import { Screen } from '@/terminal/shell'
import { T } from '@/terminal/theme'
import { B, Card, Num, Row, Skeleton, Tabs, TitleRow, Txt } from '@/terminal/ui'
import { openMarket } from './markets'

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
  const [tab, setTab] = useState<'all' | SignalKind>('all')
  const signals = q.data?.signals
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: signals?.length ?? 0 }
    signals?.forEach((s) => { c[s.kind] = (c[s.kind] ?? 0) + 1 })
    return c
  }, [signals])
  const list = (signals ?? []).filter((s) => tab === 'all' || s.kind === tab)
  const lead = signals?.find((s) => s.kind === 'move' && !s.thin)
  const biggest = [...(signals ?? []).filter((s) => s.kind === 'whale')].sort((a, b) => b.size - a.size)[0]

  const size = (s: Signal) =>
    s.sizeUnit === 'usd' ? usd(s.size) : s.sizeUnit === 'contracts' ? `${Math.round(s.size).toLocaleString()} ct` : `${s.size.toFixed(1)} pts`
  const when = (s: Signal) => (s.at ? ago(s.at) : s.window === '24h' ? '24h' : 'now')

  return (
    <Screen crumb="Signals" onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <TitleRow
        title="Signals"
        finding={signals ? (lead ? <><B>{lead.title}</B> moved the most on real volume ({lead.detail.replace(/^Up|^Down/, (x) => x.toLowerCase())}).{biggest ? <> The largest trade was <B>{usd(biggest.size)}</B> on {biggest.title}.</> : null}</> : 'Quiet right now. Nothing has moved enough to flag.') : 'Scanning every market…'}
      />
      <Tabs<'all' | SignalKind> items={[['all', 'All'], ['move', 'Big moves'], ['whale', 'Large trades'], ['gap', 'Venue gaps'], ['edge', 'Edges']]} value={tab} onChange={setTab} counts={signals ? counts : undefined} />

      <Card title="Live feed" meta={signals ? `${list.length} signals, strongest first` : ''} body={false}>
        <View style={{ height: 8 }} />
        {q.isError ? <Txt color={T.muted} style={{ padding: 16 }}>Couldn&apos;t load signals. Pull to retry.</Txt> : null}
        {q.isPending ? <View style={{ paddingHorizontal: 16 }}><Skeleton rows={8} /></View> : list.length === 0 ? <Txt color={T.muted} style={{ padding: 16 }}>Nothing in this group right now.</Txt> : list.map((s, i) => {
          const r = routeFor(s.href)
          return (
            <Row key={s.id} first={i === 0} onPress={r ? () => openMarket(router, r.venue, r.id) : undefined}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <Kind k={s.kind} />
                <Txt size={12} color={T.faint}>{when(s)}</Txt>
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Txt w={500}>{s.title}</Txt>
                  <Txt size={12} lh={17} color={T.faint}>
                    {s.detail}
                    {s.thin ? '  · thin' : ''}
                  </Txt>
                </View>
                <Num style={{ textAlign: 'right' }}>{size(s)}</Num>
              </View>
            </Row>
          )
        })}
        <View style={{ height: 6 }} />
      </Card>

      <Card title="What each signal means">
        <View style={{ gap: 14 }}>
          {([
            ['move', 'A market moved 4 points or more in 24 hours. Moves on very little volume are marked thin, because a few small trades can push them.'],
            ['whale', 'A single trade of $20,000 or more on Polymarket. Near-certain markets (above 96% or below 4%) are left out.'],
            ['gap', 'The same question costs different amounts on Kalshi and Polymarket. Check both rules before trading it.'],
            ['edge', "Crada's fair value differs from the price by 10 points or more, after the spread."],
          ] as [SignalKind, string][]).map(([k, d]) => (
            <View key={k} style={{ gap: 2 }}>
              <Kind k={k} />
              <Txt color={T.muted}>{d}</Txt>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  )
}
