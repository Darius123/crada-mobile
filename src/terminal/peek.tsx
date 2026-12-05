import { useRouter } from 'expo-router'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { BackHandler, PanResponder, Pressable, Share, StyleSheet, View } from 'react-native'
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { pct, usdK } from '@/lib/tformat'
import { Glass } from './glass'
import { EASE_DRAWER, haptic, SPRING } from './motion'
import { B, Num, Txt } from './text'
import { T } from './theme'
import { Btn, GapStrip, Thumb, Venue } from './ui'

export interface PeekItem { venue: 'polymarket' | 'kalshi'; id: string; q: string; sub?: string; p: number; fair?: number; v24: number; img?: string; end?: number }

let current: PeekItem | null = null
const subs = new Set<() => void>()
export const peek = (m: PeekItem | null) => {
  current = m
  subs.forEach((f) => f())
}
const usePeek = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => current)

/** Host for the long-press peek: mounted once above the navigator so it covers the rail. */
export function PeekHost() {
  const item = usePeek()
  const [shown, setShown] = useState<PeekItem | null>(null)
  const router = useRouter()
  const { bottom } = useSafeAreaInsets()
  const y = useSharedValue(600)
  const dim = useSharedValue(0)

  useEffect(() => {
    if (item) {
      setShown(item)
      y.value = 600
      y.value = withTiming(0, { duration: 320, easing: EASE_DRAWER })
      dim.value = withTiming(1, { duration: 220 })
    }
  }, [item, y, dim])

  useEffect(() => {
    if (!item) return
    const s = BackHandler.addEventListener('hardwareBackPress', () => {
      close()
      return true
    })
    return () => s.remove()
  })

  const close = () => {
    y.value = withTiming(600, { duration: 200, easing: EASE_DRAWER }, (done) => {
      if (done) runOnJS(setShown)(null)
    })
    dim.value = withTiming(0, { duration: 180 })
    peek(null)
  }

  const closeRef = useRef(close)
  closeRef.current = close
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx),
      // free downward, damped upward: things slow before they stop
      onPanResponderMove: (_, g) => {
        y.value = g.dy > 0 ? g.dy : -Math.sqrt(-g.dy) * 3
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 120 || g.vy > 0.5) closeRef.current()
        else y.value = withSpring(0, SPRING)
      },
      onPanResponderTerminate: () => {
        y.value = withSpring(0, SPRING)
      },
    }),
  ).current

  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }))
  const back = useAnimatedStyle(() => ({ opacity: dim.value }))
  if (!shown) return null
  const m = shown
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.55)' }, back]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close preview" />
      </Animated.View>
      <Animated.View
        style={[{ position: 'absolute', left: 10, right: 10, bottom: bottom + 10 }, sheet]}
        {...pan.panHandlers}
      >
        <Glass float radius={26} intensity={45} tint="rgba(16,16,20,0.72)" style={{ padding: 18, gap: 14 }}>
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', marginTop: -6 }} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Thumb uri={m.img} size={40} />
            <View style={{ flex: 1 }}>
              <Txt w={600} size={16} lh={21}>{m.q}</Txt>
              {m.sub ? <Txt size={12} color={T.faint}>{m.sub}</Txt> : null}
            </View>
          </View>
          <View style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1 }}>
              <Txt size={12} color={T.muted}>Chance</Txt>
              <Num w={500} size={28}>{pct(m.p, 1)}</Num>
            </View>
            {m.fair != null ? (
              <View style={{ flex: 1 }}>
                <Txt size={12} color={T.muted}>Crada fair</Txt>
                <Num w={500} size={28} color={T.accentInk}>{pct(m.fair, 1)}</Num>
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <Txt size={12} color={T.muted}>Volume, 24h</Txt>
              <Num w={500} size={28}>{usdK(m.v24)}</Num>
            </View>
          </View>
          {m.fair != null ? (
            <View style={{ gap: 6 }}>
              <GapStrip market={m.p} fair={m.fair} />
              <Txt size={12} color={T.muted}>
                The market is <B>{Math.abs((m.fair - m.p) * 100).toFixed(1)} points</B> {m.fair > m.p ? 'below' : 'above'} Crada&apos;s fair value.
              </Txt>
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Venue name={m.venue === 'kalshi' ? 'Kalshi' : 'Polymarket'} />
            {m.end ? <Num size={12} color={T.faint}>closes {new Date(m.end * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</Num> : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Btn wide primary label="Open market" onPress={() => {
                close()
                router.push({ pathname: '/market/[venue]/[id]', params: { venue: m.venue, id: m.id } })
              }} />
            </View>
            <View style={{ width: 92 }}>
              <Btn wide label="Share" onPress={() => {
                haptic.tap()
                Share.share({ message: `${m.q} https://crada.fun/${m.venue === 'kalshi' ? 'kalshi' : 'market'}/${encodeURIComponent(m.id)}` }).catch(() => undefined)
              }} />
            </View>
          </View>
        </Glass>
      </Animated.View>
    </View>
  )
}
