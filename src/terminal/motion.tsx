import * as Haptics from 'expo-haptics'
import type { ReactNode } from 'react'
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'

// Crisp terminal motion: strong ease-out, short, nearly no bounce.
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1)
export const EASE_DRAWER = Easing.bezier(0.32, 0.72, 0, 1)
export const SPRING = { damping: 22, stiffness: 260, mass: 0.9, reduceMotion: ReduceMotion.System } as const
export const SPRING_LENS = { damping: 18, stiffness: 220, mass: 0.8, reduceMotion: ReduceMotion.System } as const
export const fast = (ms = 200) => ({ duration: ms, easing: EASE_OUT, reduceMotion: ReduceMotion.System })

/** Haptics, matched to intent. Fails silently where unsupported. */
export const haptic = {
  select: () => Haptics.selectionAsync().catch(() => undefined),
  tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined),
  firm: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined),
  ok: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined),
  warn: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined),
}

const APressable = Animated.createAnimatedComponent(Pressable)

/** Pressable that answers the finger: scales to 0.97 on press (120ms), springs back on release. */
export function Press({ children, style, scale = 0.97, feedback, onPress, ...p }: PressableProps & { children: ReactNode; style?: StyleProp<ViewStyle>; scale?: number; feedback?: keyof typeof haptic }) {
  const s = useSharedValue(1)
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }))
  return (
    <APressable
      {...p}
      onPress={(e) => {
        if (feedback) haptic[feedback]()
        onPress?.(e)
      }}
      onPressIn={(e) => {
        s.value = withTiming(scale, fast(120))
        p.onPressIn?.(e)
      }}
      onPressOut={(e) => {
        s.value = withSpring(1, SPRING)
        p.onPressOut?.(e)
      }}
      style={[style, a]}
    >
      {children}
    </APressable>
  )
}
