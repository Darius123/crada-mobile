import { useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Linking, Pressable, Share, View } from 'react-native'

import { bestEdge, fairValue, hedgeFor, type Asset, type EdgeMarket } from '@/lib/edge'
import {
  useEdge, useHistory, useImpact, useKalBook, useKalMarket, usePoly, usePolyBook, usePolyMarket, useSpotHistory, type Venue,
} from '@/lib/terminal-api'
import { ago, cents, closeDate, daysUntil, pct, pts, shortDate, usd, usdK } from '@/lib/tformat'
import { PriceChart } from '@/terminal/charts'
import { useAlerts } from '@/lib/alerts'
import { Screen } from '@/terminal/shell'
import { T } from '@/terminal/theme'
import { Attribution, Btn, Card, GapStrip, Kpis, Note, Num, Seg, SidePick, Skeleton, TitleRow, Txt } from '@/terminal/ui'
import { AlertCard } from './alert-card'
import { openMarket } from './markets'

const NAME: Record<Asset, string> = { BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana' }
const BY_NAME: Record<string, Asset> = { Bitcoin: 'BTC', Ethereum: 'ETH', Solana: 'SOL' }
const POLY_TOUCH = /^Will (Bitcoin|Ethereum|Solana) (dip to|reach) \$([\d,]+) by December 31, 2026\?$/
const ET = 6 * 3600

interface Level { p: number; q: number }
interface Trade { when: string; label: string; buy: boolean; price: number; size: string }

export function MarketScreen({ venue, id }: { venue: Venue; id: string }) {
  const router = useRouter()
  const kal = venue === 'kalshi'
  const pm = usePolyMarket(id, !kal)
  const km = useKalMarket(id, kal)
  const pb = usePolyBook(id, !kal)
  const kb = useKalBook(id, kal)
  const hist = useHistory(venue, id)
  const impact = useImpact(venue, id)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [alertOpen, setAlertOpen] = useState(false)
  const myAlerts = useAlerts(id)
  const edgeQ = useEdge()
  const polyList = usePoly()
  const [side, setSide] = useState<'yes' | 'no' | null>(null)
  const [stake, setStake] = useState(100)
  const [now] = useState(() => Date.now() / 1000)

  const question = kal ? km.data?.question : pm.data?.question
  const loaded = kal ? !!km.data : !!pm.data
  const failed = kal ? km.isError : pm.isError

  // One price snapshot: the live book when we have it.
  let bid: number | null = null, yesAsk: number | null = null, noAsk: number | null = null, mid: number | null = null
  let bids: Level[] = [], asks: Level[] = [], trades: Trade[] = []
  if (kal) {
    const k = km.data, b = kb.data
    bid = b?.yes.at(-1)?.[0] ?? k?.yesBid ?? null
    const noBid = b?.no.at(-1)?.[0] ?? k?.noBid ?? null
    yesAsk = noBid != null ? +(1 - noBid).toFixed(2) : k?.yesAsk ?? null
    noAsk = bid != null ? +(1 - bid).toFixed(2) : k?.noAsk ?? null
    mid = bid != null && yesAsk != null ? (bid + yesAsk) / 2 : yesAsk
    bids = [...(b?.yes ?? [])].reverse().slice(0, 6).map(([p, q]) => ({ p, q }))
    asks = [...(b?.no ?? [])].reverse().slice(0, 6).map(([p, q]) => ({ p: +(1 - p).toFixed(2), q }))
    trades = (b?.trades ?? []).slice(0, 8).map((x) => ({ when: x.t.slice(11, 16), label: `Bought ${x.side.toUpperCase()}`, buy: x.side === 'yes', price: x.side === 'yes' ? x.yes : 1 - x.yes, size: Math.round(x.n).toLocaleString() }))
  } else {
    const b = pb.data
    bid = b?.bids[0]?.[0] ?? null
    yesAsk = b?.asks[0]?.[0] ?? null
    noAsk = bid != null ? +(1 - bid).toFixed(3) : null
    mid = bid != null && yesAsk != null ? (bid + yesAsk) / 2 : pm.data?.probability ?? null
    bids = (b?.bids ?? []).slice(0, 6).map(([p, q]) => ({ p, q }))
    asks = (b?.asks ?? []).slice(0, 6).map(([p, q]) => ({ p, q }))
    trades = (b?.trades ?? []).slice(0, 8).map((x) => ({ when: ago(x.t), label: `${x.side === 'BUY' ? 'Bought' : 'Sold'} ${x.outcome}`, buy: x.side === 'BUY', price: x.price, size: usd(x.usd) }))
  }
  const multi = !kal && (pm.data?.outcomes?.length ?? 0) > 2
  const outcome = !kal ? pb.data?.outcome ?? null : null

  // Crada Edge: Kalshi crypto contracts directly; Polymarket's matching touch questions via the Kalshi strike.
  const touch = !kal ? question?.match(POLY_TOUCH) : null
  const em: EdgeMarket | undefined = edgeQ.data?.markets.find((x) =>
    kal ? x.ticker === id : !!touch && x.asset === BY_NAME[touch[1]] && x.kind === (touch[2] === 'dip to' ? 'touch-down' : 'touch-up') && x.k === +touch[3].replace(/,/g, ''),
  )
  const A = em ? edgeQ.data!.assets[em.asset] : undefined
  const under = useSpotHistory(em?.asset ?? null).data
  const fair = em && A?.spot && A.vol ? fairValue(em, A.spot, A.vol) : null
  const be = fair != null ? bestEdge(fair, yesAsk, noAsk) : null
  const pick = side ?? be?.side ?? 'yes'
  const curve = em && kal ? (edgeQ.data?.markets ?? []).filter((x) => x.series === em.series) : []

  // Moments that moved it: 8+ point jumps, biggest per 24h, last three.
  const H = hist.data?.history
  const moves = useMemo(
    () =>
      (H ?? [])
        .map((p, i, a) => (i ? { ...p, from: a[i - 1].p, d: p.p - a[i - 1].p } : null))
        .filter((x): x is NonNullable<typeof x> => !!x && Math.abs(x.d) >= 0.08)
        .reduce<{ t: number; p: number; from: number; d: number }[]>((acc, x) => {
          const last = acc[acc.length - 1]
          if (last && x.t - last.t < 86400) {
            if (Math.abs(x.d) > Math.abs(last.d)) acc[acc.length - 1] = x
            return acc
          }
          return [...acc, x]
        }, [])
        .slice(-3),
    [H],
  )
  const underAt = (t: number) => (under?.length ? under.reduce((a, x) => (Math.abs(x.t - t) < Math.abs(a.t - t) ? x : a)).p : null)
  const underMove = (t: number) => {
    const end = Math.min(t, now), a = underAt(end - 86400), b = underAt(end)
    return a && b ? b / a - 1 : null
  }
  const shift = kal ? ET : 0

  const close = kal ? km.data?.closeTime : pm.data ? Date.parse(pm.data.endDate) / 1000 : undefined
  const kpis = [
    { l: multi ? `Chance: ${outcome ?? 'leader'}` : `Chance (${kal ? 'Kalshi' : 'Polymarket'})`, v: mid != null ? pct(mid, 1) : '—', d: bid != null || yesAsk != null ? `${bid != null ? cents(bid) : '—'} bid · ${yesAsk != null ? cents(yesAsk) : '—'} ask` : undefined },
    ...(em ? [{ l: 'Crada fair', v: fair != null ? pct(fair, 1) : '—', accent: true }] : []),
    kal
      ? { l: 'Volume, 24h', v: km.data ? Math.round(km.data.volume24h).toLocaleString() : '—', d: 'contracts' }
      : { l: 'Total traded', v: pm.data ? usdK(pm.data.volume) : '—', },
    kal
      ? { l: 'Open interest', v: km.data ? Math.round(km.data.openInterest).toLocaleString() : '—', d: 'contracts' }
      : { l: 'Liquidity', v: pm.data?.liquidity ? usdK(pm.data.liquidity) : '—', },
    { l: 'Closes', v: close ? closeDate(close) : '—', d: close ? `${daysUntil(close)}d` : undefined },
  ]

  const tradeUrl = kal ? km.data?.tradeUrl : pm.data?.tradeUrl
  const webUrl = `https://crada.fun/${kal ? 'kalshi' : 'market'}/${encodeURIComponent(id)}`
  const crumb = (
    <Txt numberOfLines={1}>
      <Txt color={T.faint}>Markets / </Txt>
      <Txt w={600}>{em ? `${em.asset} ${em.label.toLowerCase()}` : question ?? '…'}</Txt>
    </Txt>
  )
  const refresh = () => {
    ;(kal ? km : pm).refetch()
    ;(kal ? kb : pb).refetch()
    hist.refetch()
  }

  if (failed) {
    return (
      <Screen crumb={crumb} back tape={false}>
        <Card><Txt color={T.muted}>Could not load this market.</Txt><View style={{ marginTop: 12 }}><Btn label="Back to markets" onPress={() => router.back()} /></View></Card>
      </Screen>
    )
  }

  const qmax = Math.max(1, ...bids.map((x) => x.q), ...asks.map((x) => x.q))
  const level = (l: Level, color: string, right: boolean) => (
    <View key={`${l.p}`} style={{ height: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6 }}>
      <View style={{ position: 'absolute', top: 2, bottom: 2, [right ? 'right' : 'left']: 0, width: `${(l.q / qmax) * 100}%`, backgroundColor: color, opacity: 0.22 }} />
      <Num size={12}>{kal ? cents(l.p) : `${(l.p * 100).toFixed(1)}¢`}</Num>
      <Num size={12} color={T.muted}>{Math.round(l.q).toLocaleString()}</Num>
    </View>
  )

  return (
    <Screen crumb={crumb} back onRefresh={refresh} refreshing={hist.isRefetching}>
      <TitleRow title={question ?? 'Loading…'} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn label="Share" onPress={() => Share.share({ message: `${question} ${webUrl}` }).catch(() => undefined)} />
        {tradeUrl ? <Btn label={`Open on ${kal ? 'Kalshi' : 'Polymarket'}`} onPress={() => Linking.openURL(tradeUrl)} /> : null}
        <Btn label={alertOpen ? 'Close' : 'Alert'} onPress={() => setAlertOpen((o) => !o)} />
      </View>
      {alertOpen || myAlerts.length ? <AlertCard venue={venue} market={id} title={question ?? ''} price={mid} open={alertOpen} onDone={() => setAlertOpen(false)} /> : null}

      <Kpis items={kpis} />

      <Card title="Price" meta={multi && outcome ? outcome : undefined}>
        <View style={{ flexDirection: 'row', gap: 14, marginBottom: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 2, backgroundColor: T.accent }} /><Txt size={12} color={T.faint}>Chance</Txt></View>
          {em ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 2, backgroundColor: T.faint }} /><Txt size={12} color={T.faint}>{NAME[em.asset]} price</Txt></View> : null}
        </View>
        {H ? <PriceChart series={H} under={em ? under : undefined} fair={fair} marks={moves.map((x) => x.t)} etShift={shift} /> : <Skeleton rows={6} />}
        {moves.length > 0 ? (
          <View style={{ marginTop: 12 }}>
                        {moves.map((x, i) => {
              const u = em ? underMove(x.t) : null
              return (
                <View key={x.t} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 9, borderTopWidth: 1, borderColor: T.rule }}>
                  <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: T.accentInk, alignItems: 'center', justifyContent: 'center' }}>
                    <Num size={11} color={T.accentInk}>{i + 1}</Num>
                  </View>
                  <Num color={T.muted} style={{ flex: 1 }}>{shortDate(x.t - shift)}   {cents(x.from)} → {cents(x.p)}</Num>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Num color={x.d > 0 ? T.pos : T.neg}>{`${x.d > 0 ? '+' : '−'}${Math.abs(x.d * 100).toFixed(0)} pts`}</Num>
                    {u != null && em ? <Num size={12} color={T.muted}>{`${em.asset} ${u >= 0 ? '+' : '−'}${Math.abs(u * 100).toFixed(1)}%`}</Num> : null}
                  </View>
                </View>
              )
            })}
          </View>
        ) : null}
        {em ? <Attribution /> : null}
      </Card>

      {em && A?.spot && A.vol && fair != null && yesAsk != null && noAsk != null ? (
        <Card title="Crada Edge" meta={<Pressable onPress={() => router.navigate('/edge')}><Txt size={12} color={T.faint}>All edges →</Txt></Pressable>}>
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row' }}>
              {[
                ['Market', pct(mid ?? yesAsk, 1), T.text],
                ['Fair value', pct(fair, 1), T.accentInk],
                ['Edge', be ? pts(be.edge) : '—', be && be.edge > 0.01 ? (be.side === 'no' ? T.neg : T.pos) : T.faint],
              ].map(([l, v, c]) => (
                <View key={l} style={{ flex: 1 }}>
                  <Txt size={12} color={T.muted}>{l}</Txt>
                  <Num size={22} color={c}>{v}</Num>
                </View>
              ))}
            </View>
            <GapStrip market={mid ?? yesAsk} fair={fair} />
            <SidePick
              value={pick}
              onChange={(k) => setSide(k as 'yes' | 'no')}
              items={[
                { key: 'yes', label: <Txt color={pick === 'yes' ? T.text : T.muted}>Buy YES <Num>{cents(yesAsk)}</Num></Txt> },
                { key: 'no', label: <Txt color={pick === 'no' ? T.text : T.muted}>Buy NO <Num>{cents(noAsk)}</Num></Txt> },
              ]}
            />
            {(() => {
              const ask = pick === 'yes' ? yesAsk : noAsk
              const n = stake / ask
              const worth = n * (pick === 'yes' ? fair : 1 - fair)
              const h = hedgeFor({ ...em, yesAsk, noAsk }, pick, stake, A.spot!, A.vol!)
              return (
                <Txt lh={21}>
                  <Num>{usd(stake)} → {n.toFixed(1)} {pick.toUpperCase()}</Num><Txt color={T.faint}>  worth </Txt><Num color={T.accentInk}>{usd(worth, 2)}</Num>
                  {h && A.perp ? <><Txt color={T.faint}>{'\n'}Hedge </Txt><Txt w={600} color={h.direction === 'short' ? T.neg : T.pos}>{h.direction} {h.units.toFixed(em.asset === 'BTC' ? 4 : 3)} {em.asset}-PERP</Txt></> : null}
                                  </Txt>
              )
            })()}
            <Seg items={[[10, '$10'], [100, '$100'], [1000, '$1,000']]} value={stake} onChange={setStake} />
            {tradeUrl ? <Btn wide primary label={`Buy ${pick.toUpperCase()} at ${cents(pick === 'yes' ? yesAsk : noAsk)}`} onPress={() => Linking.openURL(tradeUrl)} /> : null}
            {A.perp ? <Btn wide label={`Open ${em.asset}-PERP on Phoenix`} onPress={() => Linking.openURL(A.perp!.url)} /> : null}
            <Note>Not advice. Phoenix unavailable in the US and UK.</Note>
          </View>
        </Card>
      ) : loaded ? (
        <Card title="Trade">
          <View style={{ gap: 12 }}>
            <SidePick
              value={pick}
              onChange={(k) => setSide(k as 'yes' | 'no')}
              items={[
                { key: 'yes', label: <Txt color={pick === 'yes' ? T.text : T.muted}>Buy YES <Num>{yesAsk != null ? cents(yesAsk) : '—'}</Num></Txt> },
                { key: 'no', label: <Txt color={pick === 'no' ? T.text : T.muted}>Buy NO <Num>{noAsk != null ? cents(noAsk) : '—'}</Num></Txt> },
              ]}
            />
            {tradeUrl ? <Btn wide primary label={`Buy ${pick.toUpperCase()} on ${kal ? 'Kalshi' : 'Polymarket'}`} onPress={() => Linking.openURL(tradeUrl)} /> : null}
          </View>
        </Card>
      ) : null}

      <Card title="Order book" meta={`${kal ? 'Kalshi' : 'Polymarket'} · ${multi && outcome ? outcome : 'YES'}`}>
        {!(kal ? kb.data : pb.data) ? <Skeleton rows={6} /> : (
          <>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}><Txt size={12} color={T.faint}>Bids</Txt><Txt size={12} color={T.faint}>{kal ? 'Contracts' : 'Shares'}</Txt></View>
                {bids.length ? bids.map((b) => level(b, T.pos, true)) : <Note>Empty</Note>}
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}><Txt size={12} color={T.faint}>Asks</Txt><Txt size={12} color={T.faint}>{kal ? 'Contracts' : 'Shares'}</Txt></View>
                {asks.length ? asks.map((a) => level(a, T.neg, false)) : <Note>Empty</Note>}
              </View>
            </View>
            {yesAsk != null && bid != null ? <Note style={{ alignItems: 'center', marginTop: 8 }}>Spread {((yesAsk - bid) * 100).toFixed(kal ? 0 : 1)}¢ · mid {pct(mid ?? 0, 1)}</Note> : null}
            <Txt size={12} color={T.muted} style={{ marginTop: 14, marginBottom: 4 }}>Last trades{kal ? ', UTC' : ''}</Txt>
            {trades.length === 0 ? <Note>No recent trades.</Note> : trades.map((x, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10, height: 24, alignItems: 'center' }}>
                <Num size={12} color={T.faint} style={{ width: 56 }}>{x.when}</Num>
                <Txt size={12} color={x.buy ? T.pos : T.neg} style={{ flex: 1 }} numberOfLines={1}>{x.label}</Txt>
                <Num size={12}>{cents(x.price)}</Num>
                <Num size={12} color={T.muted} style={{ minWidth: 56, textAlign: 'right' }}>{x.size}</Num>
              </View>
            ))}
          </>
        )}
      </Card>

      {multi && pm.data?.outcomes ? (
        <Card title="Every outcome" meta={`${pm.data.outcomes.length} outcomes`}>
          {[...pm.data.outcomes].sort((a, b) => b.probability - a.probability).map((o, i) => (
            <View key={o.name} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: T.rule, gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Txt style={{ flex: 1 }}>{o.name}</Txt>
                <Num>{pct(o.probability, 1)}</Num>
              </View>
              <View style={{ height: 2, backgroundColor: T.track }}><View style={{ height: 2, width: `${o.probability * 100}%`, backgroundColor: i === 0 ? T.accent : T.bar }} /></View>
            </View>
          ))}
        </Card>
      ) : null}

      <Card title="News impact" meta="before → 24h after">
        {impact.isPending ? <Skeleton rows={4} /> : !impact.data?.stories.length ? <Note>No recent news.</Note> : impact.data.stories.slice(0, 6).map((n, i) => {
          const when = n.minsAgo < 120 ? `${n.minsAgo}m` : n.minsAgo < 2880 ? `${Math.round(n.minsAgo / 60)}h` : `${Math.round(n.minsAgo / 1440)}d`
          return (
            <Pressable key={i} onPress={() => Linking.openURL(n.link)} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: T.rule, gap: 6 }}>
              <View>
                <Txt numberOfLines={2}>{n.title}</Txt>
                <Txt size={12} color={T.faint}>{n.source} · {when}</Txt>
              </View>
              {n.inRange && !n.moves.some((m) => Math.round((m.after - m.before) * 100) !== 0) ? <Txt size={12} color={T.faint}>No reaction</Txt> : null}
              {n.inRange ? n.moves.filter((m) => Math.round((m.after - m.before) * 100) !== 0).map((m) => {
                const d = Math.round((m.after - m.before) * 100)
                return (
                  <View key={m.outcome} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Txt size={12} numberOfLines={1} color={m.mentioned ? T.accentInk : T.muted} style={{ flex: 1 }}>{impact.data!.binary ? 'Yes' : m.outcome}</Txt>
                    <Num size={12} color={T.faint}>{cents(m.before)} → {cents(m.after)}</Num>
                    <Num size={12} color={d === 0 ? T.faint : d > 0 ? T.pos : T.neg} style={{ width: 34, textAlign: 'right' }}>{d === 0 ? '0' : `${d > 0 ? '+' : '−'}${Math.abs(d)}`}</Num>
                  </View>
                )
              }) : null}
            </Pressable>
          )
        })}
      </Card>

      {curve.length > 1 && em ? (
        <Card title="The whole curve" meta={em.kind === 'terminal' ? `${em.asset} on ${shortDate(em.closeTime)}` : `${NAME[em.asset]} ${em.kind === 'touch-down' ? 'dips to' : 'hits'} …`}>
          <View style={{ flexDirection: 'row', paddingBottom: 6 }}>
            <Txt size={12} color={T.faint} style={{ flex: 1 }}>Strike</Txt>
            <Txt size={12} color={T.faint} style={{ width: 58, textAlign: 'right' }}>Kalshi</Txt>
            <Txt size={12} color={T.faint} style={{ width: 58, textAlign: 'right' }}>Poly</Txt>
            <Txt size={12} color={T.faint} style={{ width: 58, textAlign: 'right' }}>Fair</Txt>
          </View>
          {[...curve].sort((x, y) => (y.k ?? y.lo ?? 0) - (x.k ?? x.lo ?? 0)).map((x) => {
            const kp = x.ticker === id && mid != null ? mid : x.mid ?? x.yesAsk ?? 0
            const f = A?.spot && A.vol ? fairValue(x, A.spot, A.vol) : x.fair
            const pq = x.k && x.kind !== 'terminal' ? `Will ${NAME[x.asset]} ${x.kind === 'touch-down' ? 'dip to' : 'reach'} $${x.k.toLocaleString('en-US')} by December 31, 2026?` : null
            const pp = pq ? polyList.data?.find((p) => p.question === pq)?.probability ?? null : null
            const me = x.ticker === id
            return (
              <Pressable key={x.ticker} disabled={me} onPress={() => openMarket(router, 'kalshi', x.ticker)} style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: T.rule, backgroundColor: me ? T.active : 'transparent', marginHorizontal: -16, paddingHorizontal: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Txt w={me ? 600 : 400} style={{ flex: 1 }} numberOfLines={1}>{x.label}</Txt>
                  <Num style={{ width: 58, textAlign: 'right' }}>{pct(kp, 1)}</Num>
                  <Num color={pp == null ? T.faint : T.text} style={{ width: 58, textAlign: 'right' }}>{pp != null ? pct(pp, 1) : '—'}</Num>
                  <Num color={T.accentInk} style={{ width: 58, textAlign: 'right' }}>{pct(f, 1)}</Num>
                </View>
                <View style={{ marginTop: 4 }}><GapStrip market={kp} fair={f} /></View>
              </Pressable>
            )
          })}
        </Card>
      ) : null}

      {loaded ? (
        <Card title="How it resolves">
          <Pressable onPress={() => setRulesOpen((o) => !o)}>
            <Txt color={T.muted} numberOfLines={rulesOpen ? undefined : 3}>{kal ? km.data!.rulesPrimary : pm.data!.description || 'See the venue for the full rules.'}</Txt>
            {rulesOpen ? null : <Txt size={12} color={T.accentInk} style={{ marginTop: 4 }}>More</Txt>}
          </Pressable>
        </Card>
      ) : <Skeleton rows={4} />}

    </Screen>
  )
}
