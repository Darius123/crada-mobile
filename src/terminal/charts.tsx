import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Circle, G, Line, Polyline, Text as SText } from 'react-native-svg'

import { pct, shortDate, usd } from '@/lib/tformat'
import { Num, Txt } from './text'
import { F, T } from './theme'

export interface Pt { t: number; p: number }

const niceMax = (v: number) => (v <= 0.25 ? 0.25 : v <= 0.5 ? 0.5 : v <= 0.75 ? 0.75 : 1)

/**
 * Chance over time (accent), the underlying coin from CoinGecko below it (grey), Crada fair as a dashed line,
 * numbered moments, and a finger scrub that reads both series at once.
 */
export function PriceChart({ series, under, fair, marks = [], height = 170, etShift = 0 }: { series: Pt[]; under?: Pt[]; fair?: number | null; marks?: number[]; height?: number; etShift?: number }) {
  const [W, setW] = useState(0)
  const [hover, setHover] = useState<number | null>(null)
  if (series.length < 2) return <Txt color={T.muted} style={{ paddingVertical: 30 }}>Not enough trading history yet.</Txt>
  const L = 34, R = under ? 46 : 8, Tp = marks.length ? 26 : 10, h1 = height, gap = 22, h2 = under ? 70 : 0, B = 20
  const t0 = series[0].t, t1 = series[series.length - 1].t
  const X = (t: number) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R)
  const ymax = niceMax(Math.max(...series.map((s) => s.p), fair ?? 0))
  const step = ymax <= 0.25 ? 0.05 : ymax <= 0.5 ? 0.1 : 0.25
  const Y1 = (v: number) => Tp + (1 - v / ymax) * h1
  const yt: number[] = []
  for (let v = 0; v <= ymax + 1e-9; v += step) yt.push(+v.toFixed(2))
  const u = (under ?? []).filter((x) => x.t >= t0 - 86400 && x.t <= t1 + 86400)
  const ustep = 10 ** Math.floor(Math.log10(Math.max(1, (Math.max(...u.map((x) => x.p), 1) - Math.min(...u.map((x) => x.p), 0)) / 2)))
  const umin = u.length ? Math.floor(Math.min(...u.map((x) => x.p)) / ustep) * ustep : 0
  const umax = u.length ? Math.ceil(Math.max(...u.map((x) => x.p)) / ustep) * ustep : 1
  const Y2 = (v: number) => Tp + h1 + gap + (1 - (v - umin) / (umax - umin || 1)) * h2
  const ut: number[] = []
  if (u.length) for (let v = umin; v <= umax + 1e-9; v += ustep) ut.push(v)
  const H = Tp + h1 + (under ? gap + h2 : 0) + B
  const xstep = Math.ceil(series.length / Math.max(3, Math.min(4, Math.floor((W - L - R) / 80))))
  const clampX = (t: number) => Math.max(L, Math.min(X(t), W - R))
  const lbl = { fontFamily: F.num, fontSize: 10, fill: T.faint }

  const at = (x: number) => {
    const t = t0 + ((x - L) / (W - L - R)) * (t1 - t0)
    let i = 0
    for (let k = 0; k < series.length; k++) if (Math.abs(series[k].t - t) < Math.abs(series[i].t - t)) i = k
    return i
  }
  const hp = hover != null ? series[hover] : null
  const hu = hp && u.length ? u.reduce((a, x) => (Math.abs(x.t - hp.t) < Math.abs(a.t - hp.t) ? x : a)) : null
  const markXs = marks.filter((t, i) => i === 0 || X(t) - X(marks[i - 1]) >= 22)

  return (
    <View>
      <View style={{ height: 18, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        {hp ? (
          <>
            <Num size={12} color={T.faint}>{shortDate(hp.t - etShift)}</Num>
            <Num size={12} color={T.accentInk}>{pct(hp.p, 1)}</Num>
            {hu ? <Num size={12} color={T.muted}>{usd(hu.p, hu.p < 100 ? 2 : 0)}</Num> : null}
          </>
        ) : <Txt size={12} color={T.faint}>Drag across the chart to read it</Txt>}
      </View>
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        style={{ height: H }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => setHover(at(e.nativeEvent.locationX))}
        onResponderMove={(e) => setHover(at(e.nativeEvent.locationX))}
        onResponderRelease={() => setHover(null)}
        accessibilityLabel="Chance over time"
      >
        {W > 0 ? (
          <Svg width={W} height={H} pointerEvents="none">
            {yt.map((v) => (
              <G key={`y${v}`}>
                <Line x1={L} x2={W - R} y1={Y1(v)} y2={Y1(v)} stroke={T.rule} />
                <SText x={L - 6} y={Y1(v) + 3} textAnchor="end" {...lbl}>{`${Math.round(v * 100)}%`}</SText>
              </G>
            ))}
            {ut.map((v) => (
              <G key={`u${v}`}>
                <Line x1={L} x2={W - R} y1={Y2(v)} y2={Y2(v)} stroke={T.rule} />
                <SText x={W - R + 5} y={Y2(v) + 3} {...lbl}>{v >= 1000 ? `$${v / 1000}K` : usd(v)}</SText>
              </G>
            ))}
            {fair != null ? <Line x1={L} x2={W - R} y1={Y1(fair)} y2={Y1(fair)} stroke={T.accentInk} strokeDasharray="4 4" /> : null}
            {fair != null ? <SText x={W - R - 2} y={Y1(fair) - 4} textAnchor="end" {...lbl} fill={T.accentInk}>{`Fair ${pct(fair)}`}</SText> : null}
            <Polyline fill="none" stroke={T.accent} strokeWidth={2} points={series.map((s) => `${X(s.t).toFixed(1)},${Y1(s.p).toFixed(1)}`).join(' ')} />
            {u.length > 1 ? <Polyline fill="none" stroke={T.faint} strokeWidth={1.5} points={u.map((s) => `${clampX(s.t).toFixed(1)},${Y2(s.p).toFixed(1)}`).join(' ')} /> : null}
            {series.map((s, i) => (i % xstep === 0 && i < series.length - xstep / 2 ? <SText key={s.t} x={X(s.t)} y={H - 5} textAnchor="middle" {...lbl}>{shortDate(s.t - etShift)}</SText> : null))}
            {markXs.map((t) => (
              <G key={`m${t}`}>
                <Line x1={X(t)} x2={X(t)} y1={Tp - 4} y2={Tp + h1 + (under ? gap + h2 : 0)} stroke={T.control} />
                <Circle cx={X(t)} cy={Tp - 14} r={9} fill="#000" stroke={T.accentInk} />
                <SText x={X(t)} y={Tp - 10.5} textAnchor="middle" fontFamily={F.numMedium} fontSize={10} fill={T.accentInk}>{String(marks.indexOf(t) + 1)}</SText>
              </G>
            ))}
            {hp ? (
              <G>
                <Line x1={X(hp.t)} x2={X(hp.t)} y1={Tp} y2={Tp + h1 + (under ? gap + h2 : 0)} stroke={T.muted} />
                <Circle cx={X(hp.t)} cy={Y1(hp.p)} r={4} fill={T.text} />
                {hu ? <Circle cx={clampX(hu.t)} cy={Y2(hu.p)} r={3} fill={T.text} /> : null}
              </G>
            ) : null}
          </Svg>
        ) : null}
      </View>
    </View>
  )
}

const money = (v: number) => (v >= 1000 ? `$${v.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : v >= 1 ? `$${v.toFixed(2)}` : `$${v.toPrecision(3)}`)

/** A coin's price (CoinGecko) with a finger scrub; the line takes the period's direction colour. */
export function CoinChart({ series, height = 200, days }: { series: Pt[]; height?: number; days: number }) {
  const [W, setW] = useState(0)
  const [hover, setHover] = useState<number | null>(null)
  if (series.length < 2) return <Txt color={T.muted} style={{ paddingVertical: 30 }}>No price history.</Txt>
  const L = 4, R = 54, Tp = 8, B = 20
  const t0 = series[0].t, t1 = series[series.length - 1].t
  const lo = Math.min(...series.map((s) => s.p)), hi = Math.max(...series.map((s) => s.p))
  const pad = (hi - lo) * 0.08 || hi * 0.01
  const X = (t: number) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R)
  const Y = (v: number) => Tp + (1 - (v - (lo - pad)) / (hi - lo + 2 * pad)) * height
  const up = series[series.length - 1].p >= series[0].p
  const color = up ? T.pos : T.neg
  const H = Tp + height + B
  const ticks = [lo, (lo + hi) / 2, hi]
  const lbl = { fontFamily: F.num, fontSize: 10, fill: T.faint }
  const fmtT = (t: number) => (days <= 1 ? new Date(t * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : shortDate(t))
  const at = (x: number) => {
    const t = t0 + ((x - L) / (W - L - R)) * (t1 - t0)
    let i = 0
    for (let k = 0; k < series.length; k++) if (Math.abs(series[k].t - t) < Math.abs(series[i].t - t)) i = k
    return i
  }
  const hp = hover != null ? series[hover] : null
  const chg = hp ? hp.p / series[0].p - 1 : null
  return (
    <View>
      <View style={{ height: 18, flexDirection: 'row', gap: 12 }}>
        {hp ? (
          <>
            <Num size={12} color={T.faint}>{fmtT(hp.t)}</Num>
            <Num size={12}>{money(hp.p)}</Num>
            <Num size={12} color={chg! >= 0 ? T.pos : T.neg}>{`${chg! >= 0 ? '+' : '−'}${Math.abs(chg! * 100).toFixed(2)}%`}</Num>
          </>
        ) : <Txt size={12} color={T.faint}>Drag across the chart to read it</Txt>}
      </View>
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        style={{ height: H }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => setHover(at(e.nativeEvent.locationX))}
        onResponderMove={(e) => setHover(at(e.nativeEvent.locationX))}
        onResponderRelease={() => setHover(null)}
        accessibilityLabel="Price over time"
      >
        {W > 0 ? (
          <Svg width={W} height={H} pointerEvents="none">
            {ticks.map((v, i) => (
              <G key={i}>
                <Line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={T.rule} />
                <SText x={W - R + 6} y={Y(v) + 3} {...lbl}>{money(v)}</SText>
              </G>
            ))}
            <Polyline fill="none" stroke={color} strokeWidth={1.75} points={series.map((s) => `${X(s.t).toFixed(1)},${Y(s.p).toFixed(1)}`).join(' ')} />
            {[0, 0.5, 1].map((f) => {
              const t = t0 + f * (t1 - t0)
              return <SText key={f} x={X(t)} y={H - 5} textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'} {...lbl}>{fmtT(t)}</SText>
            })}
            {hp ? (
              <G>
                <Line x1={X(hp.t)} x2={X(hp.t)} y1={Tp} y2={Tp + height} stroke={T.muted} />
                <Circle cx={X(hp.t)} cy={Y(hp.p)} r={4} fill={T.text} />
              </G>
            ) : null}
          </Svg>
        ) : null}
      </View>
    </View>
  )
}

/** Tiny 7-day line for list rows. */
export function Spark({ data, width = 56, height = 22 }: { data: number[]; width?: number; height?: number }) {
  if (!data || data.length < 2) return <View style={{ width, height }} />
  const lo = Math.min(...data), hi = Math.max(...data)
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * width).toFixed(1)},${(height - 1 - ((v - lo) / (hi - lo || 1)) * (height - 2)).toFixed(1)}`).join(' ')
  return (
    <Svg width={width} height={height}>
      <Polyline points={pts} fill="none" stroke={data[data.length - 1] >= data[0] ? T.pos : T.neg} strokeWidth={1.25} />
    </Svg>
  )
}
