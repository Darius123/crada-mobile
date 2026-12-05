import { useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { G, Line, Path, Rect, Text as SText } from 'react-native-svg'

import { bestEdge, fairValue, hedgeFor, type Asset, type EdgeMarket } from '@/lib/edge'
import { useEdge } from '@/lib/terminal-api'
import { cents, daysUntil, pct, pts, usd, usdK } from '@/lib/tformat'
import { Screen } from '@/terminal/shell'
import { Slider } from '@/terminal/slider'
import { F, T } from '@/terminal/theme'
import { Attribution, B, Btn, Card, GapStrip, KV, Note, Num, Row, Skeleton, Tabs, TitleRow, Txt } from '@/terminal/ui'
import { openMarket } from './markets'
import { PmRow } from './trade'
import { usePmMarkets } from '@/lib/trade'

type Priced = EdgeMarket & { f: number }
const KIND = { terminal: 'Price at expiry', 'touch-up': 'Touch ↑', 'touch-down': 'Touch ↓' } as const

/** The crowd's year-end distribution (Kalshi buckets, grey bars) against Crada's fair distribution (accent steps). */
function Distribution({ buckets, spot }: { buckets: Priced[]; spot: number }) {
  const [W, setW] = useState(0)
  let b = buckets.filter((x) => x.lo != null && x.hi != null).sort((x, y) => x.lo! - y.lo!)
  const mass = (x: Priced) => Math.max(x.mid ?? 0, x.f)
  while (b.length > 3 && mass(b[0]) < 0.008) b = b.slice(1)
  while (b.length > 3 && mass(b[b.length - 1]) < 0.008) b = b.slice(0, -1)
  if (!b.length) return <Txt color={T.muted} style={{ paddingVertical: 30 }}>No price-at-expiry ladder for this asset.</Txt>
  const H = 220, L = 34, R = 6, Tp = 22, Bt = 22
  const lo = b[0].lo!, hi = b[b.length - 1].hi!
  const ymaxRaw = Math.max(...b.map(mass)), step = ymaxRaw > 0.3 ? 0.1 : 0.05, ymax = Math.ceil((ymaxRaw + 0.001) / step) * step
  const X = (v: number) => L + ((v - lo) / (hi - lo)) * (W - L - R)
  const Y = (v: number) => Tp + (1 - v / ymax) * (H - Tp - Bt)
  const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), lstep = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw)!
  const ticks: number[] = []
  for (let v = Math.ceil(lo / lstep) * lstep; v <= hi; v += lstep) ticks.push(v)
  const yt: number[] = []
  for (let v = 0; v <= ymax + 1e-9; v += step) yt.push(v)
  const path = b.map((x, i) => `${i ? 'L' : 'M'}${X(x.lo!)},${Y(x.f)}L${X(x.hi!)},${Y(x.f)}`).join('')
  const lbl = { fontFamily: F.num, fontSize: 10, fill: T.faint }
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H }} accessibilityLabel="Kalshi year-end price buckets against Crada fair value">
      {W > 0 ? (
        <Svg width={W} height={H}>
          {yt.map((v) => (
            <G key={v}>
              <Line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={T.rule} />
              <SText x={L - 6} y={Y(v) + 3} textAnchor="end" {...lbl}>{`${Math.round(v * 100)}%`}</SText>
            </G>
          ))}
          {b.map((x) => (
            <Rect key={x.ticker} x={X(x.lo!) + 0.5} y={Y(x.mid ?? 0)} width={Math.max(1, X(x.hi!) - X(x.lo!) - 1)} height={Y(0) - Y(x.mid ?? 0)} fill={T.bar} />
          ))}
          <Path d={path} fill="none" stroke={T.accent} strokeWidth={2} />
          {ticks.map((v) => (
            <SText key={v} x={X(v)} y={H - 6} textAnchor="middle" {...lbl}>{v >= 1000 ? `$${v / 1000}K` : `$${v}`}</SText>
          ))}
          {spot > lo && spot < hi ? (
            <G>
              <Line x1={X(spot)} x2={X(spot)} y1={Tp - 8} y2={Y(0)} stroke={T.text} />
              <SText x={Math.min(X(spot) + 5, W - 90)} y={Tp - 10} {...lbl} fill={T.text}>{`Spot ${usd(spot, spot < 100 ? 2 : 0)}`}</SText>
            </G>
          ) : null}
        </Svg>
      ) : null}
    </View>
  )
}

export function EdgeScreen() {
  const pm = usePmMarkets()
  const router = useRouter()
  const q = useEdge()
  const [asset, setAsset] = useState<Asset>('BTC')
  const pmList = (pm.data?.markets ?? []).filter((m) => !m.resolved && m.spec.asset === asset).sort((a, b) => Math.abs(b.edge ?? 0) - Math.abs(a.edge ?? 0))
  const [only, setOnly] = useState(true)
  const [mult, setMult] = useState(1)
  const assets = q.data?.assets

  const priced: Priced[] = useMemo(
    () =>
      !assets
        ? []
        : q.data!.markets.map((m) => {
            const a = assets[m.asset]
            if (!a.spot || !a.vol) return { ...m, f: m.fair }
            const f = fairValue(m, a.spot, a.vol * mult)
            return { ...m, f, fair: f, ...bestEdge(f, m.yesAsk, m.noAsk) }
          }),
    [q.data, assets, mult],
  )
  const mis = priced.filter((m) => m.edge > 0.01)
  const top = [...mis].sort((x, y) => y.edge - x.edge)[0]
  const mine = priced.filter((m) => m.asset === asset)
  const rows = mine.filter((m) => !only || m.edge > 0.01).sort((x, y) => y.edge - x.edge)
  const a = assets?.[asset]
  const vol = (a?.vol ?? 0) * mult
  const dp = asset === 'BTC' ? 4 : asset === 'ETH' ? 3 : 2
  const buckets = mine.filter((m) => m.kind === 'terminal')
  const low = a?.spot ? buckets.filter((x) => x.hi != null && x.hi <= a.spot! * 0.9) : []
  const crowdLow = low.reduce((s, x) => s + (x.mid ?? 0), 0)
  const fairLow = low.reduce((s, x) => s + x.f, 0)
  const count = (k: Asset) => priced.filter((m) => m.asset === k && m.edge > 0.01).length

  return (
    <Screen crumb="Edge" onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <TitleRow
        title="Edge"
        finding={top ? <><B>{mis.length} of {priced.length}</B> mispriced at {mult.toFixed(2)}× vol</> : undefined}
      />
      {q.isError ? (
        <Card>
          <Txt color={T.muted}>Could not reach the Edge engine.</Txt>
          <View style={{ marginTop: 10 }}><Btn label="Retry" onPress={() => q.refetch()} /></View>
        </Card>
      ) : null}

      <View style={{ gap: 12 }}>
        <Tabs<Asset> items={[['BTC', 'BTC'], ['ETH', 'ETH'], ['SOL', 'SOL']]} value={asset} onChange={setAsset} counts={assets ? { BTC: count('BTC'), ETH: count('ETH'), SOL: count('SOL') } : undefined} />
        <View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Txt color={T.muted}>How wild will crypto get?</Txt>
            <Num>{mult.toFixed(2)}× · {Math.round(vol * 100)}% vol</Num>
          </View>
          <Slider min={0.5} max={2} step={0.05} value={mult} onChange={setMult} label="Volatility, as a multiple of the last 90 days" />
        </View>
      </View>

      <Card title="Trade on Crada" meta="pm-AMM · devnet">
        {pm.isPending ? <Skeleton rows={3} /> : pmList.length === 0 ? <Txt color={T.muted}>No open {asset} markets right now.</Txt> : pmList.slice(0, 6).map((m, i) => <PmRow key={m.address} m={m} first={i === 0} />)}
      </Card>

      <Card
        title={`Where ${asset} ends 2026: the crowd against Crada`}
        meta={undefined}
      >
        <View style={{ flexDirection: 'row', gap: 14, marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 10, backgroundColor: T.bar }} /><Txt size={12} color={T.faint}>Kalshi order book</Txt></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 2, backgroundColor: T.accent }} /><Txt size={12} color={T.faint}>Crada fair value</Txt></View>
        </View>
        {a?.spot ? <Distribution buckets={buckets} spot={a.spot} /> : <Skeleton rows={6} />}
        {low.length > 0 ? <Note style={{ marginTop: 6 }}>Below {usd(Math.round((a!.spot! * 0.9) / 1000) * 1000)}: the crowd puts {pct(crowdLow)} on it, Crada {pct(fairLow)} at your volatility view.</Note> : null}
      </Card>

      <Card title={asset} meta="What fair value is built from">
        {a ? (
          <>
            <KV
              rows={[
                ['Price (CoinGecko)', a.spot ? usd(a.spot, a.spot < 100 ? 2 : 0) : '—'],
                ['24h', <Num key="c" color={a.change24h < 0 ? T.neg : T.pos}>{`${a.change24h >= 0 ? '+' : '−'}${Math.abs(a.change24h).toFixed(2)}%`}</Num>],
                ['Realised volatility, 90 days', a.vol ? (a.vol * 100).toFixed(1) + '%' : '—'],
                ['Your view', <Num key="v" color={T.accentInk}>{(vol * 100).toFixed(1)}%</Num>],
                [`Phoenix ${asset}-PERP`, a.perp ? usd(a.perp.mark, a.perp.mark < 100 ? 2 : 0) : '—'],
                ['Funding, per year', a.perp ? `${a.perp.fundingAnnualized >= 0 ? '+' : '−'}${Math.abs(a.perp.fundingAnnualized * 100).toFixed(1)}%` : '—'],
                ['Perp volume, 24h', a.perp ? usdK(a.perp.dayVolumeUsd) : '—'],
              ]}
            />
            {a.perp ? (
              <Note style={{ marginTop: 10 }}>
                {a.perp.fundingAnnualized >= 0
                  ? `Longs pay shorts ${(a.perp.fundingAnnualized * 100).toFixed(1)}% a year, so a short hedge earns funding while you hold it.`
                  : `Shorts pay longs ${Math.abs(a.perp.fundingAnnualized * 100).toFixed(1)}% a year.`}
              </Note>
            ) : null}
            <Attribution style={{ marginTop: 8 }} />
          </>
        ) : <Skeleton rows={7} />}
      </Card>

      <Card
        title={`${rows.length} ${only ? 'mispriced ' : ''}${asset} markets`}
        meta={
          <Pressable onPress={() => setOnly((o) => !o)} accessibilityRole="checkbox" accessibilityState={{ checked: only }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 14, height: 14, borderRadius: 3, borderWidth: 1, borderColor: only ? T.accent : T.control, backgroundColor: only ? T.accent : 'transparent' }} />
            <Txt size={12} color={T.muted}>Only mispriced</Txt>
          </Pressable>
        }
        body={false}
      >
        <View style={{ height: 8 }} />
        {!assets ? <View style={{ paddingHorizontal: 16 }}><Skeleton rows={4} /></View> : rows.length === 0 ? (
          <Txt color={T.muted} style={{ padding: 16 }}>No {asset} market looks mispriced at this view. Move the slider to test another.</Txt>
        ) : rows.map((m, i) => {
          const mk = m.mid ?? m.yesAsk ?? 0
          const h = m.side && a?.spot ? hedgeFor(m, m.side, 100, a.spot, vol) : null
          const take = m.edge > 0.01 && m.side
          return (
            <Row key={m.ticker} first={i === 0} onPress={() => openMarket(router, 'kalshi', m.ticker)}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Txt w={500}>{m.label}</Txt>
                  <Txt size={12} lh={16} color={T.faint}>{KIND[m.kind]} · closes in {daysUntil(m.closeTime)}d</Txt>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  {take ? (
                    <Txt w={600} color={m.side === 'yes' ? T.pos : T.neg}>Buy {m.side!.toUpperCase()} <Num color={T.faint}>{cents((m.side === 'yes' ? m.yesAsk : m.noAsk) ?? 0)}</Num></Txt>
                  ) : <Txt color={T.faint}>Fair</Txt>}
                  <Num size={12} color={T.muted}>{take ? `${pts(m.edge)} pts` : ''}</Num>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
                <Num size={12} style={{ width: 34 }}>{pct(mk)}</Num>
                <View style={{ flex: 1 }}><GapStrip market={mk} fair={m.f} /></View>
                <Num size={12} color={T.accentInk} style={{ width: 34, textAlign: 'right' }}>{pct(m.f)}</Num>
              </View>
              {h && take && h.notional >= 1 ? (
                <Txt size={12} color={T.faint} style={{ marginTop: 4 }}>Hedge per $100: {h.direction === 'short' ? 'short' : 'long'} <Num size={12} color={T.muted}>{usd(h.notional)}</Num> ({h.units.toFixed(dp)} {asset})</Txt>
              ) : null}
            </Row>
          )
        })}
        <View style={{ height: 6 }} />
      </Card>
      <Note>Fair value: a standard option-pricing model on the live price and 90 days of realised volatility. Crypto has fatter tails than the model assumes. A model, not advice.</Note>
    </Screen>
  )
}
