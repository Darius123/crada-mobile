import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Image, RefreshControl, View } from 'react-native'
import Animated, { cancelAnimation, Easing, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { useEdge, useSignals } from '@/lib/terminal-api'
import { Num, Txt } from './text'
import { Glass, GlassPane } from './glass'
import { haptic, Press, SPRING, SPRING_LENS } from './motion'
import { PAD, T } from './theme'

/** The terminal's own nav icons (same paths as crada.fun). */
export const ICON = {
  Markets: 'M4 19V9m6 10V5m6 14v-7m4 7H3',
  Signals: 'M3 12h4l2-6 4 12 2-6h6',
  Edge: 'M4 18 10 12l4 4 6-8M15 8h5v5',
  Crypto: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-2.5 5.5h4a2 2 0 0 1 0 4h-4m0-4v8m0-4h4.5a2 2 0 0 1 0 4H9.5M11 6.5v2m0 8v2',
  Trade: 'M4 20c4 0 6-16 16-16M4 4v16h16',
  Wallet: 'M4 7h16v12H4zM9 7V5h6v2M4 12h16',
  Back: 'M15 5l-7 7 7 7',
  Bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2Zm4 4h4',
  Star: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7L12 3z',
  Search: 'M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm9 15-4.5-4.5',
} as const

export function Icon({ d, size = 18, color = T.text, fill }: { d: string; size?: number; color?: string; fill?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill ?? 'none'} stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <Path d={d} />
    </Svg>
  )
}

/** Top bar: mark, breadcrumb, wallet. Sits inside the glass header. */
export function TopBar({ crumb, back }: { crumb: ReactNode; back?: boolean }) {
  const router = useRouter()
  const { account } = useMobileWallet()
  const addr = account?.address.toString()
  return (
    <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: PAD }}>
      {back ? (
        <Press onPress={() => router.back()} hitSlop={12} accessibilityLabel="Back" feedback="tap" style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)' }}>
          <Icon d={ICON.Back} size={18} />
        </Press>
      ) : (
        <Image source={require('../../assets/brand/crada-icon.png')} style={{ width: 26, height: 26 }} />
      )}
      <View style={{ flex: 1, minWidth: 0 }}>{typeof crumb === 'string' ? <Txt w={600} numberOfLines={1}>{crumb}</Txt> : crumb}</View>
      <Press
        onPress={() => router.navigate('/wallet')}
        feedback="tap"
        style={{ height: 32, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' }}
        accessibilityLabel={addr ? 'Your wallet' : 'Connect wallet'}
      >
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: addr ? T.pos : T.accent }} />
        {addr ? <Num size={12}>{`${addr.slice(0, 4)}…${addr.slice(-4)}`}</Num> : <Txt size={12} w={500}>Connect</Txt>}
      </Press>
    </View>
  )
}

/** A Bloomberg-style tape: live BTC, ETH, SOL (CoinGecko) and the day's biggest market moves, scrolling. */
export function TickerTape() {
  const edge = useEdge()
  const sig = useSignals()
  const items = useMemo(() => {
    const a = edge.data?.assets
    const spot = a
      ? (['BTC', 'ETH', 'SOL'] as const).map((k) => ({ k: `s-${k}`, label: k, value: a[k].spot ? `$${a[k].spot!.toLocaleString('en-US', { maximumFractionDigits: a[k].spot! < 100 ? 2 : 0 })}` : '—', ch: a[k].change24h, unit: '%' }))
      : []
    const moves = (sig.data?.signals ?? [])
      .filter((s) => s.kind === 'move' && !s.thin)
      .slice(0, 8)
      .map((s) => {
        const m = s.detail.match(/(Up|Down) (\d+) points? in 24h to (\d+)¢/)
        return { k: s.id, label: s.title.replace(/^Will /, '').replace(/\?$/, ''), value: m ? `${m[3]}¢` : '', ch: m ? (m[1] === 'Up' ? +m[2] : -+m[2]) : 0, unit: ' pts' }
      })
    return [...spot, ...moves]
  }, [edge.data, sig.data])

  const [w, setW] = useState(0)
  const x = useSharedValue(0)
  useEffect(() => {
    if (!w) return
    x.value = 0
    x.value = withRepeat(withTiming(-w, { duration: w * 28, easing: Easing.linear }), -1)
    return () => cancelAnimation(x)
  }, [w, x])
  const s = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))
  if (!items.length) return <View style={{ height: 28 }} />

  const strip = (key: string, measure?: boolean) => (
    <View key={key} onLayout={measure ? (e) => setW(e.nativeEvent.layout.width) : undefined} style={{ flexDirection: 'row' }}>
      {items.map((it) => (
        <View key={it.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRightWidth: 1, borderColor: 'rgba(255,255,255,0.06)', height: 28 }}>
          <Txt size={12} color={T.muted} numberOfLines={1} style={{ maxWidth: 210 }}>{it.label}</Txt>
          <Num size={12}>{it.value}</Num>
          <Num size={12} color={it.ch > 0 ? T.pos : it.ch < 0 ? T.neg : T.faint}>
            {`${it.ch > 0 ? '▲' : it.ch < 0 ? '▼' : ''}${Math.abs(it.ch).toFixed(it.unit === '%' ? 1 : 0)}${it.unit}`}
          </Num>
        </View>
      ))}
    </View>
  )
  return (
    <View style={{ height: 28, overflow: 'hidden', borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.06)' }} accessibilityLabel="Live prices and market moves">
      <Animated.View style={[{ flexDirection: 'row', position: 'absolute', left: 0, top: 0 }, s]}>
        {strip('a', true)}
        {strip('b')}
      </Animated.View>
    </View>
  )
}

export const RAIL_H = 64

/**
 * A terminal page. Content scrolls under a floating glass header (top bar + tape); on tab pages the
 * glass rail floats over the bottom, so the purple data refracts through both.
 */
export function Screen({ crumb, back, children, onRefresh, refreshing = false, tape = true }: { crumb: ReactNode; back?: boolean; children: ReactNode; onRefresh?: () => void; refreshing?: boolean; tape?: boolean }) {
  const { top, bottom } = useSafeAreaInsets()
  const head = top + 52 + (tape ? 28 : 0)
  const y = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y
  })
  // the header's rim sharpens once content slides beneath it
  const rim = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, 24], [0, 1], 'clamp') }))
  return (
    <View style={{ flex: 1, backgroundColor: T.ground }}>
      <GlassPane>
        <Animated.ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: PAD, paddingTop: head + 18, paddingBottom: (back ? 40 : RAIL_H + 36) + bottom, gap: 20 }}
          scrollIndicatorInsets={{ top: head }}
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} progressViewOffset={head} tintColor={T.accent} colors={[T.accent]} progressBackgroundColor={T.raised} /> : undefined}
        >
          {children}
        </Animated.ScrollView>
      </GlassPane>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0 }}>
        <Glass float radius={0} intensity={30} tint="rgba(0,0,0,0.42)" style={{ paddingTop: top }}>
          <TopBar crumb={crumb} back={back} />
          {tape ? <TickerTape /> : null}
        </Glass>
        <Animated.View style={[{ height: 1, backgroundColor: T.border }, rim]} />
      </View>
    </View>
  )
}

const TAB_ICON: Record<string, string> = { index: ICON.Markets, signals: ICON.Signals, edge: ICON.Edge, crypto: ICON.Crypto, trade: ICON.Trade, wallet: ICON.Wallet }

/**
 * The floating glass rail. A lighter glass lens sits under the active tab and springs between tabs,
 * stretching as it travels; drag along the rail and the lens follows your thumb, clicking past each tab.
 */
export function Rail({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets()
  const routes = state.routes.filter((r) => TAB_ICON[r.name])
  const [W, setW] = useState(0)
  const cell = routes.length ? (W - 12) / routes.length : 0
  const activeIdx = routes.findIndex((r) => r.key === state.routes[state.index].key)
  const x = useSharedValue(0)
  const stretch = useSharedValue(1)
  const lift = useSharedValue(1)
  const dragging = useRef(false)
  const hoverIdx = useRef(activeIdx)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    if (!cell || dragging.current) return
    x.value = withSpring(6 + activeIdx * cell, SPRING_LENS)
    stretch.value = withSequence(withTiming(1.18, { duration: 90 }), withSpring(1, SPRING))
  }, [activeIdx, cell, x, stretch])

  const lens = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { scaleX: stretch.value }, { scale: lift.value }] }))

  const go = (i: number) => {
    const r = routes[i]
    if (!r) return
    const e = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true })
    if (r.key !== state.routes[state.index].key && !e.defaultPrevented) navigateToTab(r.key)
  }
  // pageX, not locationX: locationX is relative to whichever tab cell the finger landed on
  const RAIL_LEFT = 12
  const idxAt = (px: number) => Math.max(0, Math.min(routes.length - 1, Math.floor((px - 6) / cell)))

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: bottom + 8, paddingHorizontal: 12 }}>
      <Glass float radius={RAIL_H / 2} intensity={42} style={{ height: RAIL_H, shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 18, elevation: 12 }}>
        <View
          style={{ flex: 1, flexDirection: 'row', paddingHorizontal: 6 }}
          onLayout={(e) => {
            setW(e.nativeEvent.layout.width)
            const c = (e.nativeEvent.layout.width - 12) / routes.length
            x.value = 6 + activeIdx * c
          }}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => {
            hoverIdx.current = idxAt(e.nativeEvent.pageX - RAIL_LEFT)
            setHover(hoverIdx.current)
            lift.value = withSpring(1.06, SPRING)
          }}
          onResponderMove={(e) => {
            const lx = e.nativeEvent.pageX - RAIL_LEFT
            if (!dragging.current && Math.abs(lx - (6 + hoverIdx.current * cell + cell / 2)) > 10) dragging.current = true
            if (!dragging.current) return
            const px = Math.max(6, Math.min(W - 6 - cell, lx - cell / 2))
            x.value = withSpring(px, { ...SPRING, stiffness: 600 })
            const i = idxAt(lx)
            if (i !== hoverIdx.current) {
              hoverIdx.current = i
              setHover(i)
              haptic.select()
            }
          }}
          onResponderRelease={() => {
            const i = hoverIdx.current
            dragging.current = false
            setHover(null)
            lift.value = withSpring(1, SPRING)
            x.value = withSpring(6 + i * cell, SPRING_LENS)
            stretch.value = withSequence(withTiming(1.12, { duration: 80 }), withSpring(1, SPRING))
            if (i !== activeIdx) haptic.select()
            go(i)
          }}
          onResponderTerminate={() => {
            dragging.current = false
            setHover(null)
            lift.value = withSpring(1, SPRING)
            x.value = withSpring(6 + activeIdx * cell, SPRING_LENS)
          }}
        >
          {cell > 0 ? (
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 6, bottom: 6, left: 0, width: cell, borderRadius: (RAIL_H - 12) / 2, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.09)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' }, lens]}>
              <View style={{ position: 'absolute', top: 0, left: 14, right: 14, height: 1, backgroundColor: 'rgba(255,255,255,0.45)' }} />
              <View style={{ position: 'absolute', bottom: 0, left: cell / 2 - 10, width: 20, height: 1, backgroundColor: T.accent }} />
            </Animated.View>
          ) : null}
          {routes.map((r, i) => {
            const opts = descriptors[r.key].options as { title?: string }
            const on = hover != null ? hover === i : i === activeIdx
            const color = on ? T.text : T.faint
            return (
              <View key={r.key} accessible accessibilityRole="tab" accessibilityLabel={opts.title ?? r.name} accessibilityState={{ selected: i === activeIdx }} onAccessibilityTap={() => go(i)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                <Icon d={TAB_ICON[r.name]} color={color} size={19} />
                <Txt size={10.5} lh={13} w={on ? 600 : 400} color={color}>{opts.title ?? r.name}</Txt>
              </View>
            )
          })}
        </View>
      </Glass>
    </View>
  )
}
