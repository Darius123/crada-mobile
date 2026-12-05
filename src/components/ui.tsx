import { useState } from 'react'
import { Image, Linking, Pressable, ScrollView, Text, View } from 'react-native'

import type { Attribution as A } from '@/lib/api'

export const PURPLE = '#7c3aed'
export const FAIR = '#b9a0ff'

/** "Price data by CoinGecko": shown wherever CoinGecko prices appear. */
export function Attribution({ attribution, note }: { attribution?: A; note?: string }) {
  const a = attribution ?? { text: 'Price data by CoinGecko', url: 'https://www.coingecko.com/en/api' }
  return (
    <Pressable onPress={() => Linking.openURL(a.url)} accessibilityRole="link" className="flex-row items-center gap-1.5 py-1">
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#8dc63f' }} />
      <Text className="text-xs text-neutral-400">
        {a.text}
        {note ? <Text className="text-neutral-500"> · {note}</Text> : null}
      </Text>
    </Pressable>
  )
}

export function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <View className="gap-0.5">
      <Text className="text-lg font-semibold text-white">{title}</Text>
      {hint ? <Text className="text-xs leading-4 text-neutral-400">{hint}</Text> : null}
    </View>
  )
}

export function Avatar({ uri: raw, label, size = 32 }: { uri: string | null | undefined; label: string; size?: number }) {
  const [bad, setBad] = useState(false)
  // CoinGecko's small logos load much faster than the large ones on mobile data
  const uri = raw?.replace('/large/', '/small/')
  if (uri && !bad) {
    return <Image source={{ uri }} onError={() => setBad(true)} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#18181f' }} />
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#1E1036', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: FAIR, fontSize: size * 0.4, fontWeight: '700' }}>{label.slice(0, 1).toUpperCase()}</Text>
    </View>
  )
}

export function Chips<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {options.map((o) => {
        const on = o.key === value
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: on ? PURPLE : '#2a2a33',
              backgroundColor: on ? '#1E1036' : 'transparent',
            }}
          >
            <Text style={{ color: on ? '#fff' : '#a3a3a3', fontSize: 13, fontWeight: on ? '600' : '500' }}>{o.label}</Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <View className={`rounded-2xl border border-neutral-800 bg-neutral-950 ${className}`}>{children}</View>
}

export function Empty({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <View className="items-center gap-3 py-10">
      <Text className="text-center text-neutral-400">{text}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} className="rounded-full border border-neutral-700 px-4 py-2">
          <Text className="text-white">Try again</Text>
        </Pressable>
      ) : null}
    </View>
  )
}
