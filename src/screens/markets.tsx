import { useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

import { useKalshi, useMovers, usePoly, type Mover, type MoverCause, type Signal } from '@/lib/terminal-api'
import { pct, usdK } from '@/lib/tformat'
import { fast, haptic } from '@/terminal/motion'
import { peek } from '@/terminal/peek'
import { ICON, Icon, Screen } from '@/terminal/shell'
import { F, T } from '@/terminal/theme'
import { Btn, Num, Row, Skeleton, Tabs, TextSel, Txt } from '@/terminal/ui'

type Cat = 'all' | 'crypto' | 'politics' | 'sports' | 'general'
const CATS: [Cat, string][] = [['all', 'All'], ['crypto', 'Crypto'], ['politics', 'Politics'], ['sports', 'Sports'], ['general', 'Culture & tech']]
interface MRow { venue: 'polymarket' | 'kalshi'; id: string; q: string; sub?: string; p: number; v24: number; cat: string; end: number; img?: string }

export function openMarket(router: ReturnType<typeof useRouter>, venue: 'polymarket' | 'kalshi', id: string) {
  router.push({ pathname: '/market/[venue]/[id]', params: { venue, id } })
}

const SLOPE_W = 148

/** The signature: where the market was 24h ago (ring) and where it is now (dot), on a 0–100 track. The dot travels on mount. */
function Slope({ from, now }: { from: number; now: number }) {
  const up = now >= from
  const c = up ? T.pos : T.neg
  const a = Math.min(from, now) * SLOPE_W
  const b = Math.max(from, now) * SLOPE_W
  const g = useSharedValue(0)
  useEffect(() => {
    g.value = 0
    g.value = withTiming(1, fast(280))
  }, [from, now, g])
  const seg = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0.001, g.value) }] }))
  const dot = useAnimatedStyle(() => ({ transform: [{ translateX: (from + (now - from) * g.value) * SLOPE_W - 4 }] }))
  return (
    <View style={{ width: SLOPE_W, height: 12 }} accessibilityRole="image" accessibilityLabel={`From ${pct(from)} to ${pct(now)}`}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 5, height: 2, borderRadius: 1, backgroundColor: T.track }} />
      <Animated.View style={[{ position: 'absolute', top: 5, height: 2, left: a, width: Math.max(1, b - a), backgroundColor: c, transformOrigin: up ? 'left' : 'right' }, seg]} />
      <View style={{ position: 'absolute', top: 3, left: from * SLOPE_W - 3, width: 6, height: 6, borderRadius: 3, borderWidth: 1, borderColor: T.faint, backgroundColor: T.ground }} />
      <Animated.View style={[{ position: 'absolute', top: 2, left: 0, width: 8, height: 8, borderRadius: 4, backgroundColor: T.text }, dot]} />
    </View>
  )
}

/** Position only, for markets that didn't move. */
function Place({ p }: { p: number }) {
  return (
    <View style={{ width: SLOPE_W, height: 12 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 5, height: 2, borderRadius: 1, backgroundColor: T.track }} />
      <View style={{ position: 'absolute', top: 3, left: p * SLOPE_W - 3, width: 6, height: 6, borderRadius: 3, backgroundColor: T.bar }} />
    </View>
  )
}

function CauseTag({ c }: { c: MoverCause }) {
  if (c.kind === 'coin') return <Num size={11.5} color={(c.change ?? 0) < 0 ? T.neg : T.pos}>{c.label}</Num>
  if (c.kind === 'news') return <Txt size={11.5} lh={15} color={T.accentInk}>news</Txt>
  if (c.kind === 'whale') return <Num size={11.5} color={T.text}>{c.label}</Num>
  return <Txt size={11.5} lh={15} color={T.faint}>{c.label}</Txt>
}

const venueShort = (v: string) => (v === 'kalshi' ? 'Kalshi' : 'Poly')

function MoveRow({ m }: { m: Mover }) {
  const router = useRouter()
  return (
    <Row
      style={{ paddingHorizontal: 0, paddingVertical: 12 }}
      onPress={() => openMarket(router, m.venue, m.id)}
      onLongPress={() => peek({ venue: m.venue, id: m.id, q: m.q, sub: m.cause.headline ?? m.sub, p: m.now, v24: m.v24, img: m.img, end: m.end })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <Txt w={500} size={14} numberOfLines={1} style={{ flex: 1 }}>{m.q}</Txt>
        <Num w={500} size={17} style={{ letterSpacing: -0.4 }}>{pct(m.now)}</Num>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 7 }}>
        <Slope from={m.from} now={m.now} />
        <Num size={12} color={m.d > 0 ? T.pos : T.neg} style={{ minWidth: 30 }}>{m.d > 0 ? '+' : '−'}{Math.abs(m.d)}</Num>
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}>
          <CauseTag c={m.cause} />
          <Txt size={11.5} lh={15} color={T.faint}>· {venueShort(m.venue)}</Txt>
        </View>
      </View>
    </Row>
  )
}

function MarketRow({ r, first }: { r: MRow; first: boolean }) {
  const router = useRouter()
  return (
    <Row
      first={first}
      style={{ paddingHorizontal: 0, paddingVertical: 12 }}
      onPress={() => openMarket(router, r.venue, r.id)}
      onLongPress={() => peek({ venue: r.venue, id: r.id, q: r.q, sub: r.sub, p: r.p, v24: r.v24, img: r.img, end: r.end })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <Txt w={500} size={14} numberOfLines={1} style={{ flex: 1 }}>{r.q}</Txt>
        <Num w={500} size={17} style={{ letterSpacing: -0.4 }}>{pct(r.p)}</Num>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 7 }}>
        <Place p={r.p} />
        <Txt size={11.5} lh={15} color={T.faint} numberOfLines={1} style={{ flex: 1, textAlign: 'right' }}>
          {r.sub ? `${r.sub} · ` : ''}{usdK(r.v24)} · {venueShort(r.venue)}
        </Txt>
      </View>
    </Row>
  )
}

function Heading({ title, meta }: { title: string; meta?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 4 }}>
      <Txt w={700} size={24} lh={30} style={{ letterSpacing: -0.5 }}>{title}</Txt>
      {meta ? <Num size={12} color={T.faint}>{meta}</Num> : null}
    </View>
  )
}

export function MarketsScreen() {
  const movers = useMovers()
  const poly = usePoly()
  const kal = useKalshi()
  const [cat, setCat] = useState<Cat>('all')
  const [venue, setVenue] = useState<'all' | 'polymarket' | 'kalshi'>('all')
  const [q, setQ] = useState('')
  const [moveN, setMoveN] = useState(7)
  const [shown, setShown] = useState(20)

  const all: MRow[] = useMemo(() => {
    const p: MRow[] = (poly.data ?? []).map((m) => {
      const lead = m.outcomes && m.outcomes.length > 2 ? [...m.outcomes].sort((a, b) => b.probability - a.probability)[0] : null
      return { venue: 'polymarket', id: m.id, q: m.question, sub: lead?.name, p: lead ? lead.probability : m.probability, v24: m.volume24h, cat: m.category, end: Date.parse(m.endDate) / 1000, img: m.image }
    })
    const k: MRow[] = (kal.data ?? [])
      .filter((m) => m.yesPct != null)
      .map((m) => ({ venue: 'kalshi', id: m.id, q: m.question, sub: m.event || undefined, p: (m.yesPct ?? 0) / 100, v24: m.volume24h, cat: m.category, end: m.closeTime, img: m.image }))
    return [...p, ...k].sort((a, b) => b.v24 - a.v24)
  }, [poly.data, kal.data])

  const ql = q.trim().toLowerCase()
  const inScope = (r: { cat: string; venue: string; q: string }, c: Cat = cat) =>
    (c === 'all' || r.cat === c) && (venue === 'all' || r.venue === venue) && (!ql || r.q.toLowerCase().includes(ql))
  const moves = (movers.data?.moves ?? []).filter((m) => !m.thin && inScope(m))
  const list = all.filter((r) => inScope(r))
  const counts = Object.fromEntries(CATS.map(([k]) => [k, all.filter((r) => inScope(r, k)).length])) as Record<Cat, number>
  const loading = poly.isPending || kal.isPending

  const pick = (fn: () => void) => {
    fn()
    setMoveN(7)
    setShown(20)
  }
  const refresh = () => {
    movers.refetch()
    poly.refetch()
    kal.refetch()
  }

  return (
    <Screen crumb="Markets" onRefresh={refresh} refreshing={movers.isRefetching || poly.isRefetching}>
      <Heading title="Biggest moves" meta={loading ? undefined : `24h · ${all.length} live`} />
      <Tabs items={CATS} value={cat} onChange={(c) => pick(() => setCat(c))} counts={loading ? undefined : counts} />

      <View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Txt size={11.5} lh={15} color={T.faint}>was</Txt>
            <View style={{ width: 6, height: 6, borderRadius: 3, borderWidth: 1, borderColor: T.faint }} />
            <Txt size={11.5} lh={15} color={T.faint}>→ now</Txt>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: T.text }} />
          </View>
          <Txt size={11.5} lh={15} color={T.faint}>cause</Txt>
        </View>
        {movers.isPending ? (
          <Skeleton rows={6} />
        ) : movers.isError ? (
          <View style={{ paddingVertical: 14, gap: 10 }}>
            <Txt color={T.muted}>Couldn’t load today’s moves.</Txt>
            <Btn label="Try again" onPress={() => movers.refetch()} />
          </View>
        ) : moves.length === 0 ? (
          <Txt color={T.muted} style={{ paddingVertical: 14, borderTopWidth: 1, borderColor: T.rule }}>
            {ql ? `No moves match “${q.trim()}”.` : 'Quiet day here. Nothing moved 5+ points.'}
          </Txt>
        ) : (
          <>
            {moves.slice(0, moveN).map((m) => <MoveRow key={`${m.venue}-${m.id}`} m={m} />)}
            {moves.length > moveN ? (
              <Pressable
                onPress={() => { haptic.select(); setMoveN((n) => n + 10) }}
                style={{ minHeight: 48, justifyContent: 'center', borderTopWidth: 1, borderColor: T.rule }}
                accessibilityRole="button"
              >
                <Txt w={500} color={T.accentInk}>{moves.length - moveN} more moves</Txt>
              </Pressable>
            ) : null}
          </>
        )}
      </View>

      <Heading title="All markets" meta={loading ? undefined : `${list.length}`} />
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 12, borderRadius: 8, backgroundColor: T.surface, borderWidth: 1, borderColor: T.border }}>
          <Icon d={ICON.Search} size={15} color={T.faint} />
          <TextInput
            value={q}
            onChangeText={(t) => pick(() => setQ(t))}
            placeholder={`Search ${all.length || ''} markets`}
            placeholderTextColor={T.faint}
            selectionColor={T.accent}
            cursorColor={T.accentInk}
            style={{ flex: 1, color: T.text, fontFamily: F.ui, fontSize: 14, padding: 0 }}
            returnKeyType="search"
            accessibilityLabel="Search markets"
          />
          {q ? <Pressable onPress={() => setQ('')} hitSlop={12}><Txt size={12} color={T.faint}>Clear</Txt></Pressable> : null}
        </View>
        <TextSel items={[['all', 'All venues'], ['polymarket', 'Polymarket'], ['kalshi', 'Kalshi']]} value={venue} onChange={(v) => pick(() => setVenue(v))} />
      </View>

      <View>
        {loading ? (
          <Skeleton rows={8} />
        ) : list.length === 0 ? (
          <Txt color={T.muted} style={{ paddingVertical: 14 }}>Nothing matches.</Txt>
        ) : (
          list.slice(0, shown).map((r, i) => <MarketRow key={`${r.venue}-${r.id}`} r={r} first={i === 0} />)
        )}
        {!loading && shown < list.length ? (
          <View style={{ paddingTop: 12 }}><Btn wide label={`Show more · ${list.length - shown} left`} onPress={() => setShown((s) => s + 20)} /></View>
        ) : null}
      </View>
    </Screen>
  )
}

export function SignalLine({ s, first }: { s: Signal; first?: boolean }) {
  const router = useRouter()
  const r = s.href.match(/^\/(market|kalshi)\/([^/?#]+)/)
  return (
    <Pressable
      disabled={!r}
      onPress={() => r && openMarket(router, r[1] === 'market' ? 'polymarket' : 'kalshi', decodeURIComponent(r[2]))}
      style={{ paddingVertical: 9, borderTopWidth: first ? 0 : 1, borderColor: T.rule }}
    >
      <Txt w={500}>{s.title}</Txt>
      <Txt size={12} lh={17} color={T.faint}>{s.detail}</Txt>
    </Pressable>
  )
}
