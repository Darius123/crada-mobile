import { BlurTargetView, BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import { useFocusEffect } from 'expo-router'
import { useCallback, useRef, useSyncExternalStore, type ComponentRef, type ReactNode, type RefObject } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

/**
 * Liquid-glass chrome for Android. Android blur needs an explicit target, so each focused screen
 * registers its content as the "pane" that floating glass (rail, top bar, sheets) refracts.
 */
type Ref = RefObject<ComponentRef<typeof View> | null>
let pane: Ref | null = null
const subs = new Set<() => void>()
const setPane = (r: Ref | null) => {
  pane = r
  subs.forEach((f) => f())
}
export const usePane = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => pane)

/** Wrap a screen's content so glass can blur it. Registers on focus. */
export function GlassPane({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const ref = useRef<ComponentRef<typeof View>>(null)
  useFocusEffect(
    useCallback(() => {
      setPane(ref)
    }, []),
  )
  return (
    <BlurTargetView ref={ref} style={[{ flex: 1 }, style]}>
      {children}
    </BlurTargetView>
  )
}

/**
 * A sheet of glass: a dark tint so figures stay legible, a specular top edge and a hairline rim.
 * `float` adds live blur of the focused screen. Only for chrome that floats OUTSIDE the pane
 * (rail, header, sheets): glass inside the pane would blur itself and crash the renderer.
 */
export function Glass({ children, style, radius = 22, intensity = 38, tint = 'rgba(14,14,18,0.55)', float = false }: { children?: ReactNode; style?: StyleProp<ViewStyle>; radius?: number; intensity?: number; tint?: string; float?: boolean }) {
  const live = usePane()
  const t = float ? live : null
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
      {t ? (
        <BlurView blurTarget={t} blurMethod="dimezisBlurViewSdk31Plus" intensity={intensity} tint="dark" style={StyleSheet.absoluteFill} />
      ) : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />
      {/* specular: light catching the top edge, fading down */}
      <LinearGradient colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0.02)', 'rgba(255,255,255,0)']} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.16)' }]} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: radius, right: radius, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.35)' }} />
      {children}
    </View>
  )
}
