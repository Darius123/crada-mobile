import { useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'

import { fairValue, type Asset } from '@/lib/edge'
import { useEdge, useKalshi, usePoly, useSignals, type Signal } from '@/lib/terminal-api'
import { pct, usdK } from '@/lib/tformat'
import { peek } from '@/terminal/peek'
import { ICON, Icon, Screen } from '@/terminal/shell'
import { T, F } from '@/terminal/theme'
import { Btn, Card, GapStrip, Num, Row, Skeleton, Tabs, TextSel, Thumb, Txt, Venue } from '@/terminal/ui'

interface MRow { id: string; q: string; sub?: string; p: number; v24: number; cat: string; end: number; img?: string; venue: 'Polymarket' | 'Kalshi'; fair?: number }
type Cat = 'all' | 'crypto' | 'politics' | 'sports' | 'general'
const CATS: [Cat, string][] = [['all', 'All'], ['crypto', 'Crypto'], ['politics', 'Politics'], ['sports', 'Sports'], ['general', 'Culture & tech']]
const NAME: Record<string, Asset> = { Bitcoin: 'BTC', Ethereum: 'ETH', Solana: 'SOL' }
const POLY_TOUCH = /^Will (Bitcoin|Ethereum|Solana) (dip to|reach) \$([\d,]+) by December 31, 2026\?$/

export function openMarket(router: ReturnType<typeof useRouter>, venue: 'polymarket' | 'kalshi', id: string) {
  router.push({ pathname: '/market/[venue]/[id]', params: { venue, id } })
}

export function MarketsScreen() {
  const router = useRouter()
  const poly = usePoly()
  const kal = useKalshi()
  const edge = useEdge()
  const signals = useSignals()
  const [cat, setCat] = useState<Cat>('all')
  const [venue, setVenue] = useState<'all' | 'Polymarket' | 'Kalshi'>('all')
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(20)

  const all: MRow[] = useMemo(() => {
    const e = edge.data
    const fairBy = new Map((e?.markets ?? []).map((m) => [m.ticker, m.fair]))
    const polyFair = (question: string) => {
      const r = question.match(POLY_TOUCH)
      if (!r || !e) return undefined
      const asset = NAME[r[1]]
      const a = e.assets[asset]
      const k = e.markets.find((m) => m.asset === asset && m.k === +r[3].replace(/,/g, '') && m.kind === (r[2] === 'dip to' ? 'touch-down' : 'touch-up'))
      return k && a.spot && a.vol ? fairValue(k, a.spot, a.vol) : undefined
    }
    const p: MRow[] = (poly.data ?? []).map((m) => {
      const lead = m.outcomes && m.outcomes.length > 2 ? [...m.outcomes].sort((a, b) => b.probability - a.probability)[0] : null
      return { id: m.id, q: m.question, sub: lead?.name, p: lead ? lead.probability : m.probability, v24: m.volume24h, cat: m.category, end: Date.parse(m.endDate) / 1000, img: m.image, venue: 'Polymarket', fair: polyFair(m.question) }
    })
    const k: MRow[] = (kal.data ?? [])
      .filter((m) => m.yesPct != null)
      .map((m) => ({ id: m.id, q: m.question, sub: m.event || undefined, p: (m.yesPct ?? 0) / 100, v24: m.volume24h, cat: m.category, end: m.closeTime, img: m.image, venue: 'Kalshi', fair: fairBy.get(m.id) }))
    return [...p, ...k].sort((a, b) => b.v24 - a.v24)
  }, [poly.data, kal.data, edge.data])

  const ql = q.trim().toLowerCase()
  const inScope = (r: MRow, c = cat) => (c === 'all' || r.cat === c) && (venue === 'all' || r.venue === venue) && (!ql || r.q.toLowerCase().includes(ql))
  const list = all.filter((r) => inScope(r))
  const counts = Object.fromEntries(CATS.map(([k]) => [k, all.filter((r) => inScope(r, k)).length])) as Record<Cat, number>
  const loading = poly.isPending || kal.isPending
  const edges = [...(edge.data?.markets ?? [])].filter((m) => m.edge > 0.01 && m.side).sort((a, b) => b.edge - a.edge).slice(0, 5)
  const sig = signals.data?.signals ?? []
  const gap = sig.find((s) => s.kind === 'gap')
  const right: Signal[] = (gap ? [gap, ...sig.filter((s) => s !== gap)] : sig).slice(0, 5)

  const refresh = () => {
    poly.refetch()
    kal.refetch()
    edge.refetch()
    signals.refetch()
  }

  return (
    <Screen crumb="Markets" onRefresh={refresh} refreshing={poly.isRefetching || kal.isRefetching}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Txt w={700} size={26} lh={32} style={{ letterSpacing: -0.6 }}>Markets</Txt>
        {!loading ? <Num size={12} color={T.faint}>{all.length} live</Num> : null}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 38, paddingHorizontal: 10, borderWidth: 1, borderColor: T.border, borderRadius: 6, backgroundColor: T.surface }}>
        <Icon d={ICON.Search} size={15} color={T.faint} />
        <TextInput
          value={q}
          onChangeText={(t) => { setQ(t); setShown(20) }}
          placeholder={`Search ${all.length || ''} markets`}
          placeholderTextColor={T.faint}
          style={{ flex: 1, color: T.text, fontFamily: F.ui, fontSize: 14, padding: 0 }}
          returnKeyType="search"
          accessibilityLabel="Search markets"
        />
        {q ? (
          <Pressable onPress={() => setQ('')} hitSlop={10}>
            <Txt size={12} color={T.faint}>Clear</Txt>
          </Pressable>
        ) : null}
      </View>

      <View style={{ gap: 10 }}>
        <Tabs items={CATS} value={cat} onChange={(c) => { setCat(c); setShown(20) }} counts={loading ? undefined : counts} />
        <TextSel items={[['all', 'All venues'], ['Polymarket', 'Polymarket'], ['Kalshi', 'Kalshi']]} value={venue} onChange={(v) => { setVenue(v); setShown(20) }} />
      </View>

      <Card title="Most traded · 24h" body={false}>
        <View style={{ height: 8 }} />
        {loading ? (
          <View style={{ paddingHorizontal: 16 }}><Skeleton rows={10} /></View>
        ) : list.length === 0 ? (
          <Txt color={T.muted} style={{ padding: 16 }}>Nothing matches.</Txt>
        ) : (
          list.slice(0, shown).map((r, i) => (
            <Row key={`${r.venue}-${r.id}`} first={i === 0} onPress={() => openMarket(router, r.venue === 'Kalshi' ? 'kalshi' : 'polymarket', r.id)} onLongPress={() => peek({ venue: r.venue === 'Kalshi' ? 'kalshi' : 'polymarket', id: r.id, q: r.q, sub: r.sub, p: r.p, fair: r.fair, v24: r.v24, img: r.img, end: r.end })}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Thumb uri={r.img} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt w={500} numberOfLines={2}>{r.q}</Txt>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 3 }}>
                    <Venue name={r.venue} />
                    {r.sub ? <Txt size={12} lh={16} color={T.faint} numberOfLines={1} style={{ flex: 1 }}>{r.sub}</Txt> : null}
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end', minWidth: 64 }}>
                  <Num w={500} size={16}>{pct(r.p)}</Num>
                  <Num size={12} color={T.muted}>{usdK(r.v24)}</Num>
                </View>
              </View>
              {r.fair != null ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, marginLeft: 40 }}>
                  <View style={{ flex: 1 }}><GapStrip market={r.p} fair={r.fair} /></View>
                  <Num size={12} color={T.accentInk}>fair {pct(r.fair)}</Num>
                </View>
              ) : null}
            </Row>
          ))
        )}
        {!loading && shown < list.length ? (
          <View style={{ padding: 16 }}><Btn wide label="Show 20 more" onPress={() => setShown((s) => s + 20)} /></View>
        ) : <View style={{ height: 6 }} />}
      </Card>

      <Card title="Widest edges" meta={<Pressable onPress={() => router.navigate('/edge')}><Txt size={12} color={T.faint}>All →</Txt></Pressable>}>
        {edge.isPending ? <Skeleton rows={4} /> : edges.length === 0 ? <Txt size={12} color={T.faint}>Nothing mispriced right now.</Txt> : edges.map((m, i) => (
          <Pressable key={m.ticker} onPress={() => openMarket(router, 'kalshi', m.ticker)} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: T.rule, gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <Txt w={500}>{m.asset} {m.label.charAt(0).toLowerCase() + m.label.slice(1)}</Txt>
              <Num>+{(m.edge * 100).toFixed(1)} <Num color={m.side === 'yes' ? T.pos : T.neg}>{m.side!.toUpperCase()}</Num></Num>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}><GapStrip market={m.mid ?? m.yesAsk ?? 0} fair={m.fair} /></View>
              <Num size={12} color={T.faint}>{pct(m.mid ?? m.yesAsk ?? 0)} → {pct(m.fair)}</Num>
            </View>
          </Pressable>
        ))}
      </Card>

      <Card title="Right now" meta={<Pressable onPress={() => router.navigate('/signals')}><Txt size={12} color={T.faint}>All →</Txt></Pressable>}>
        {signals.isPending ? <Skeleton rows={4} /> : right.map((s, i) => (
          <SignalLine key={s.id} s={s} first={i === 0} />
        ))}
      </Card>
    </Screen>
  )
}

/** A signal's numbers without the sentence: "37¢ → 96¢", "Spirit at 73¢", "44% vs fair 15%". */
export function brief(s: Signal): { text: string; value?: string; up?: boolean } {
  const d = s.detail
  let m = d.match(/(Up|Down) (\d+) points? in 24h(?:, (\d+)¢ → (\d+)¢| to (\d+)¢)/)
  if (m) {
    const now = +(m[4] ?? m[5]), dd = (m[1] === 'Up' ? 1 : -1) * +m[2]
    return { text: `${m[3] ?? now - dd}¢ → ${now}¢`, value: `${dd > 0 ? '+' : '−'}${m[2]}`, up: dd > 0 }
  }
  if ((m = d.match(/^Bought (.+) at (\d+)¢/))) return { text: `${m[1]} at ${m[2]}¢` }
  if ((m = d.match(/^Market (\d+)%, Crada fair (\d+)%\. Buy (YES|NO)/))) return { text: `${m[1]}% · fair ${m[2]}%`, value: m[3] }
  if ((m = d.match(/^Kalshi ([\d.]+)% vs Polymarket ([\d.]+)%/))) return { text: `Kalshi ${m[1]}% · Poly ${m[2]}%` }
  return { text: d.replace(/ on (Polymarket|Kalshi)/, '').split('. ')[0] }
}

export function SignalLine({ s, first }: { s: Signal; first?: boolean }) {
  const router = useRouter()
  const r = s.href.match(/^\/(market|kalshi)\/([^/?#]+)/)
  const b = brief(s)
  return (
    <Pressable
      disabled={!r}
      onPress={() => r && openMarket(router, r[1] === 'market' ? 'polymarket' : 'kalshi', decodeURIComponent(r[2]))}
      style={{ paddingVertical: 9, borderTopWidth: first ? 0 : 1, borderColor: T.rule, flexDirection: 'row', gap: 12, alignItems: 'center' }}
    >
      <View style={{ flex: 1 }}>
        <Txt w={500} numberOfLines={1}>{s.title}</Txt>
        <Num size={12} color={T.faint}>{b.text}</Num>
      </View>
      {b.value ? <Num color={b.up == null ? T.text : b.up ? T.pos : T.neg}>{b.value}</Num> : null}
    </Pressable>
  )
}
