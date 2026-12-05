import type { ReactNode } from 'react'
import { Text, type TextProps, type TextStyle } from 'react-native'

import { F, T } from './theme'

type Weight = 400 | 500 | 600 | 700
const UI: Record<Weight, string> = { 400: F.ui, 500: F.uiMedium, 600: F.uiSemi, 700: F.uiBold }

/** Body text in Public Sans. */
export function Txt({ w = 400, size = 13, color = T.text, lh, style, ...p }: TextProps & { w?: Weight; size?: number; color?: string; lh?: number }) {
  return <Text {...p} style={[{ fontFamily: UI[w], fontSize: size, lineHeight: lh ?? Math.round(size * 1.5), color }, style]} />
}

/** Figures in IBM Plex Mono, tabular. */
export function Num({ w = 400, size = 13, color = T.text, style, ...p }: TextProps & { w?: 400 | 500; size?: number; color?: string }) {
  const s: TextStyle = { fontFamily: w === 500 ? F.numMedium : F.num, fontSize: size, color, letterSpacing: -0.15, fontVariant: ['tabular-nums'] }
  return <Text {...p} style={[s, style]} />
}

/** Bold span inside a finding sentence. */
export function B({ children }: { children: ReactNode }) {
  return <Text style={{ fontFamily: F.uiMedium, color: T.text }}>{children}</Text>
}
