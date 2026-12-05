import { useRef, useState } from 'react'
import { View } from 'react-native'

import { T } from './theme'

/** A thumb-drag slider in terminal style: rule track, accent fill, white knob. */
export function Slider({ min, max, step, value, onChange, label }: { min: number; max: number; step: number; value: number; onChange: (v: number) => void; label: string }) {
  const [w, setW] = useState(0)
  const x0 = useRef(0)
  const set = (px: number) => {
    if (!w) return
    const raw = min + Math.min(1, Math.max(0, px / w)) * (max - min)
    const v = Math.round(raw / step) * step
    if (Math.abs(v - value) > 1e-9) onChange(+v.toFixed(4))
  }
  const f = (value - min) / (max - min)
  return (
    <View
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(Math.min(max, Math.max(min, value + (e.nativeEvent.actionName === 'increment' ? step : -step))))}
      onLayout={(e) => {
        setW(e.nativeEvent.layout.width)
        x0.current = e.nativeEvent.layout.x
      }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => set(e.nativeEvent.locationX)}
      onResponderMove={(e) => set(e.nativeEvent.locationX)}
      style={{ height: 36, justifyContent: 'center' }}
    >
      <View pointerEvents="none" style={{ height: 2, borderRadius: 1, backgroundColor: T.track }}>
        <View style={{ width: `${f * 100}%`, height: 2, backgroundColor: T.accent }} />
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', left: f * w - 9, width: 18, height: 18, borderRadius: 9, backgroundColor: T.text, borderWidth: 3, borderColor: T.accent }} />
    </View>
  )
}
