import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Image, Linking, Pressable, ScrollView, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated'

import { haptic, Press, SPRING, fast } from './motion'
import { B, Num, Txt } from './text'
import { PAD, RADIUS, T } from './theme'
import { pct } from '@/lib/tformat'

export { B, Num, Txt }

const UTM = '?utm_source=crada&utm_medium=referral'

/** A terminal card: surface, 1px border, 6px radius, optional header row. */
export function Card({ title, meta, children, style, body = true }: { title?: ReactNode; meta?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle>; body?: boolean }) {
  return (
    <View style={[{ backgroundColor: T.surface, borderWidth: 1, borderColor: T.border, borderRadius: RADIUS, overflow: 'hidden' }, style]}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingHorizontal: PAD, paddingTop: 14 }}>
          {typeof title === 'string' ? <Txt w={600} size={15} lh={20} style={{ flexShrink: 1 }}>{title}</Txt> : title}
          {meta ? (typeof meta === 'string' ? <Txt size={12} color={T.faint}>{meta}</Txt> : meta) : null}
        </View>
      ) : null}
      {body ? <View style={{ paddingHorizontal: PAD, paddingTop: title ? 8 : 12, paddingBottom: 14 }}>{children}</View> : children}
    </View>
  )
}

/** Page title and the one-sentence finding under it. */
export function TitleRow({ title, finding, right }: { title: string; finding?: ReactNode; right?: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Txt w={700} size={22} lh={28} style={{ letterSpacing: -0.4, flexShrink: 1 }}>{title}</Txt>
        {right}
      </View>
      {finding ? <Txt size={15} lh={22} color={T.muted}>{finding}</Txt> : null}
    </View>
  )
}

/** Tabs with Crada's one move: the selection is a 1px accent line as wide as its label, and it slides. */
export function Tabs<K extends string>({ items, value, onChange, counts }: { items: [K, string][]; value: K; onChange: (k: K) => void; counts?: Partial<Record<K, number>> }) {
  const lay = useRef<Record<string, { x: number; w: number }>>({})
  const x = useSharedValue(0)
  const w = useSharedValue(0)
  const move = (k: string, animate: boolean) => {
    const l = lay.current[k]
    if (!l) return
    x.value = animate ? withSpring(l.x, SPRING) : l.x
    w.value = animate ? withSpring(l.w, SPRING) : l.w
  }
  useEffect(() => move(value, true))
  // a 100px line scaled to the label's width: transform-only, stays on the UI thread
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: x.value + w.value / 2 - 50 }, { scaleX: w.value / 100 }] }))
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: T.border }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 22 }}>
        {items.map(([k, l]) => {
          const on = k === value
          return (
            <Pressable
              key={k}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                if (k !== value) haptic.select()
                onChange(k)
              }}
              onLayout={(e: LayoutChangeEvent) => {
                lay.current[k] = { x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width }
                if (k === value) move(k, false)
              }}
              style={{ paddingVertical: 10, flexDirection: 'row', alignItems: 'baseline' }}
            >
              <Txt color={on ? T.text : T.muted} size={14}>{l}</Txt>
              {counts?.[k] != null ? <Num size={12} color={T.faint} style={{ marginLeft: 6 }}>{counts[k]}</Num> : null}
            </Pressable>
          )
        })}
        <Animated.View style={[{ position: 'absolute', left: 0, bottom: 0, width: 100, height: 1, backgroundColor: T.accent }, line]} />
      </ScrollView>
    </View>
  )
}

/** Inline text selector (venue, period): selected item gets the 1px accent underline. */
export function TextSel<K extends string>({ items, value, onChange }: { items: [K, string][]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 }}>
      {items.map(([k, l]) => {
        const on = k === value
        return (
          <Pressable key={k} onPress={() => { if (!on) haptic.select(); onChange(k) }} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ paddingBottom: 3 }}>
            <Txt color={on ? T.text : T.faint}>{l}</Txt>
            {on ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: T.accent }} /> : null}
          </Pressable>
        )
      })}
    </View>
  )
}

/** Crada's signature: market price (white dot) against fair value (accent tick), the gap drawn in accent. Grows in on mount. */
export function GapStrip({ market, fair, width }: { market: number; fair: number; width?: number }) {
  const [w, setW] = useState(width ?? 0)
  const a = Math.min(market, fair)
  const b = Math.max(market, fair)
  const g = useSharedValue(0)
  useEffect(() => {
    g.value = 0
    g.value = withTiming(1, fast(280))
  }, [market, fair, g])
  const span = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0.001, g.value) }] }))
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Market ${pct(market)}, fair ${pct(fair)}`}
      onLayout={width ? undefined : (e) => setW(e.nativeEvent.layout.width)}
      style={{ height: 18, width: width ?? '100%' }}
    >
      <View style={{ position: 'absolute', left: 0, right: 0, top: 8, height: 2, borderRadius: 1, backgroundColor: T.track }} />
      {w > 0 ? (
        <>
          <Animated.View style={[{ position: 'absolute', top: 8, height: 2, left: a * w, width: Math.max(1, (b - a) * w), backgroundColor: T.accent, transformOrigin: market < fair ? 'left' : 'right' }, span]} />
          <View style={{ position: 'absolute', top: 3, left: fair * w - 1, width: 2, height: 12, backgroundColor: T.accentInk }} />
          <View style={{ position: 'absolute', top: 5, left: market * w - 4, width: 8, height: 8, borderRadius: 4, backgroundColor: T.text }} />
        </>
      ) : null}
    </View>
  )
}

export function Venue({ name }: { name: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: name === 'Kalshi' ? T.faint : T.text }} />
      <Txt size={12} color={T.muted}>{name}</Txt>
    </View>
  )
}

/** Loading rows that breathe. */
export function Skeleton({ rows = 5 }: { rows?: number }) {
  const o = useSharedValue(0.45)
  useEffect(() => {
    o.value = withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.45, { duration: 700 })), -1)
  }, [o])
  const s = useAnimatedStyle(() => ({ opacity: o.value }))
  return (
    <Animated.View style={[{ gap: 18, paddingVertical: 10 }, s]} aria-busy>
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={{ height: 14, borderRadius: 4, backgroundColor: T.raised, width: `${70 + (i % 3) * 10}%` }} />
      ))}
    </Animated.View>
  )
}

/** Key figures in a grid, like the terminal's KPI strip (two per row on a phone). */
export function Kpis({ items }: { items: { l: string; v: ReactNode; d?: ReactNode; accent?: boolean }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', backgroundColor: T.surface, borderWidth: 1, borderColor: T.border, borderRadius: RADIUS }}>
      {items.map((k, i) => (
        <View
          key={k.l}
          style={{
            width: items.length % 2 && i === items.length - 1 ? '100%' : '50%',
            paddingHorizontal: PAD,
            paddingVertical: 12,
            borderLeftWidth: i % 2 ? 1 : 0,
            borderTopWidth: i > 1 ? 1 : 0,
            borderColor: T.rule,
          }}
        >
          <Txt size={12} color={T.muted}>{k.l}</Txt>
          {typeof k.v === 'string' ? <Num w={500} size={20} color={k.accent ? T.accentInk : T.text} style={{ marginTop: 2 }}>{k.v}</Num> : k.v}
          {k.d ? <Txt size={12} color={T.faint}>{k.d}</Txt> : null}
        </View>
      ))}
    </View>
  )
}

/** Segmented control (stake, range). */
export function Seg<K extends string | number>({ items, value, onChange }: { items: [K, string][]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignSelf: 'flex-start', borderWidth: 1, borderColor: T.control, borderRadius: RADIUS, overflow: 'hidden' }}>
      {items.map(([k, l], i) => {
        const on = k === value
        return (
          <Pressable key={String(k)} onPress={() => { if (!on) haptic.select(); onChange(k) }} style={{ height: 30, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: on ? T.active : 'transparent', borderLeftWidth: i ? 1 : 0, borderColor: T.control }}>
            <Num size={12} color={on ? T.text : T.muted}>{l}</Num>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Two-way picker (Buy YES / Buy NO) with the accent line under the chosen side. */
export function SidePick({ items, value, onChange }: { items: { key: string; label: ReactNode }[]; value: string; onChange: (k: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: T.control, borderRadius: RADIUS, overflow: 'hidden' }}>
      {items.map((it, i) => {
        const on = it.key === value
        return (
          <Pressable key={it.key} onPress={() => { if (!on) haptic.select(); onChange(it.key) }} style={{ flex: 1, height: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? T.active : 'transparent', borderLeftWidth: i ? 1 : 0, borderColor: T.control }}>
            {typeof it.label === 'string' ? <Txt color={on ? T.text : T.muted}>{it.label}</Txt> : it.label}
            {on ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: T.accent }} /> : null}
          </Pressable>
        )
      })}
    </View>
  )
}

/** Key/value list with hairline rules. */
export function KV({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <View>
      {rows.map(([k, v], i) => (
        <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: T.rule, gap: 12 }}>
          <Txt color={T.muted} style={{ flexShrink: 1 }}>{k}</Txt>
          {typeof v === 'string' ? <Num>{v}</Num> : v}
        </View>
      ))}
    </View>
  )
}

export function Btn({ label, onPress, primary, wide, disabled, accent }: { label: ReactNode; onPress: () => void; primary?: boolean; wide?: boolean; disabled?: boolean; accent?: boolean }) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      feedback={primary || accent ? 'firm' : 'tap'}
      accessibilityRole="button"
      style={{
        height: wide ? 46 : 34,
        alignSelf: wide ? 'stretch' : 'flex-start',
        paddingHorizontal: 14,
        borderRadius: wide ? 12 : RADIUS,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: accent ? T.accent : primary ? T.text : T.control,
        backgroundColor: accent ? T.accent : primary ? T.text : 'transparent',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {typeof label === 'string' ? <Txt w={primary || accent ? 600 : 500} color={primary ? '#000' : T.text}>{label}</Txt> : label}
    </Press>
  )
}

/** A tappable row that lights up like the terminal's table rows. */
export function Row({ children, onPress, onLongPress, first, style }: { children: ReactNode; onPress?: () => void; onLongPress?: () => void; first?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Press
      onPress={onPress}
      onLongPress={onLongPress ? () => { haptic.firm(); onLongPress() } : undefined}
      delayLongPress={320}
      disabled={!onPress}
      scale={0.985}
      style={[{ paddingHorizontal: PAD, paddingVertical: 11, borderTopWidth: first ? 0 : 1, borderColor: T.rule }, style]}
    >
      {children}
    </Press>
  )
}

export function Note({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <Txt size={12} lh={17} color={T.faint}>{children}</Txt>
    </View>
  )
}

export function Thumb({ uri, size = 28, round }: { uri?: string | null; size?: number; round?: boolean }) {
  const [bad, setBad] = useState(false)
  const r = round ? size / 2 : 4
  if (!uri || bad) return <View style={{ width: size, height: size, borderRadius: r, backgroundColor: T.raised }} />
  return <Image source={{ uri: uri.replace('/large/', '/small/') }} onError={() => setBad(true)} style={{ width: size, height: size, borderRadius: r, backgroundColor: T.raised }} />
}

/** CoinGecko / GeckoTerminal credit with the official logo, linked, per CoinGecko's attribution guide. */
export function Attribution({ source = 'coingecko', style }: { source?: 'coingecko' | 'geckoterminal'; style?: StyleProp<ViewStyle> }) {
  const cg = source === 'coingecko'
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={cg ? 'Price data by CoinGecko' : 'On-chain data provided by GeckoTerminal'}
      onPress={() => Linking.openURL(`${cg ? 'https://www.coingecko.com' : 'https://www.geckoterminal.com'}${UTM}`)}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 }, style]}
    >
      <Txt size={12} color={T.faint}>{cg ? 'Price data by' : 'On-chain data provided by'}</Txt>
      {cg ? (
        <Image source={require('../../assets/brand/coingecko.png')} style={{ width: 64, height: 14 }} resizeMode="contain" />
      ) : (
        <Image source={require('../../assets/brand/geckoterminal.png')} style={{ width: 84, height: 16 }} resizeMode="contain" />
      )}
    </Pressable>
  )
}

/** A figure that flashes green or red when it changes: the terminal feels live. */
export function LiveNum({ value, text, size = 13, w = 400, color = T.text }: { value: number | null | undefined; text: string; size?: number; w?: 400 | 500; color?: string }) {
  const prev = useRef(value)
  const flash = useSharedValue(0)
  const [dir, setDir] = useState<1 | -1>(1)
  useEffect(() => {
    if (value != null && prev.current != null && value !== prev.current) {
      setDir(value > prev.current ? 1 : -1)
      flash.value = 1
      flash.value = withTiming(0, { duration: 900 })
    }
    prev.current = value
  }, [value, flash])
  const s = useAnimatedStyle(() => ({ backgroundColor: dir > 0 ? `rgba(63,192,122,${0.28 * flash.value})` : `rgba(229,86,111,${0.28 * flash.value})` }))
  return (
    <Animated.View style={[{ borderRadius: 3, paddingHorizontal: 2, marginHorizontal: -2 }, s]}>
      <Num size={size} w={w} color={color}>{text}</Num>
    </Animated.View>
  )
}

/** A change pill: ▲ 12 pts / ▼ 3.4%, tinted green or red. */
export function Delta({ v, unit = 'pts', size = 12, digits }: { v: number; unit?: '%' | 'pts' | '¢'; size?: number; digits?: number }) {
  const up = v > 0, flat = Math.abs(v) < (unit === '%' ? 0.05 : 0.5)
  const c = flat ? T.faint : up ? T.pos : T.neg
  const d = digits ?? (unit === '%' ? 1 : 0)
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 3, paddingHorizontal: 6, height: size + 10, borderRadius: (size + 10) / 2, backgroundColor: flat ? 'rgba(255,255,255,0.06)' : up ? 'rgba(63,192,122,0.14)' : 'rgba(229,86,111,0.14)' }}>
      <Num size={size} w={500} color={c}>{flat ? '—' : `${up ? '▲' : '▼'} ${Math.abs(v).toFixed(d)}${unit === 'pts' ? '' : unit}`}</Num>
      {unit === 'pts' && !flat ? <Txt size={size - 2} color={c}>pts</Txt> : null}
    </View>
  )
}

/** A thin bar showing a probability; optional ghost marker at where it was. */
export function ProbBar({ p, from, color = T.accent, height = 3 }: { p: number; from?: number; color?: string; height?: number }) {
  return (
    <View style={{ height: height + 6, justifyContent: 'center' }}>
      <View style={{ height, borderRadius: height, backgroundColor: T.track, overflow: 'hidden' }}>
        <View style={{ width: `${Math.max(1, Math.min(100, p * 100))}%`, height, backgroundColor: color }} />
      </View>
      {from != null ? <View style={{ position: 'absolute', left: `${Math.min(99, from * 100)}%`, width: 2, height: height + 6, marginLeft: -1, backgroundColor: T.muted }} /> : null}
    </View>
  )
}

/** Horizontally swiping cards, snapping per card. */
export function Carousel({ children, width = 260 }: { children: ReactNode; width?: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={width + 12} decelerationRate="fast" contentContainerStyle={{ gap: 12, paddingRight: PAD }} style={{ marginHorizontal: -PAD }}>
      <View style={{ width: PAD - 12 }} />
      {children}
    </ScrollView>
  )
}

/** A big tappable stat that doubles as a filter. */
export function StatTile({ label, value, on, onPress, dot }: { label: string; value: ReactNode; on?: boolean; onPress?: () => void; dot?: ReactNode }) {
  return (
    <Press onPress={onPress} feedback="tap" style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: on ? T.active : T.surface, borderWidth: 1, borderColor: on ? T.accent : T.border, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {dot}
        <Txt size={11} lh={14} color={on ? T.text : T.muted} numberOfLines={1}>{label}</Txt>
      </View>
      {typeof value === 'string' || typeof value === 'number' ? <Num w={500} size={22}>{value}</Num> : value}
    </Press>
  )
}

/** Section label above a block: small caps feel without the text weight. */
export function Label({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: -8 }}>
      <Txt size={12} w={600} color={T.faint} style={{ letterSpacing: 0.6, textTransform: 'uppercase' }}>{children}</Txt>
      {right}
    </View>
  )
}
