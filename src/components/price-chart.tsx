import { useState } from 'react'
import { Text, View } from 'react-native'
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg'

import { usd } from '@/lib/format'

/** Area chart of a price series. Drag across it to read a price. */
export function PriceChart({ points, width, height = 200 }: { points: { t: number; p: number }[]; width: number; height?: number }) {
  const [hover, setHover] = useState<number | null>(null)
  if (points.length < 2) return <View style={{ height }} />
  const ps = points.map((x) => x.p)
  const lo = Math.min(...ps)
  const hi = Math.max(...ps)
  const span = hi - lo || 1
  const x = (i: number) => (i / (points.length - 1)) * width
  const y = (p: number) => 8 + (1 - (p - lo) / span) * (height - 16)
  const line = points.map((pt, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(pt.p).toFixed(1)}`).join('')
  const area = `${line}L${width},${height}L0,${height}Z`
  const up = ps[ps.length - 1] >= ps[0]
  const color = up ? '#34d399' : '#fb7185'

  const pick = (px: number) => setHover(Math.max(0, Math.min(points.length - 1, Math.round((px / width) * (points.length - 1)))))
  const h = hover != null ? points[hover] : null

  return (
    <View>
      <View style={{ height: 20, justifyContent: 'center' }}>
        {h ? (
          <Text className="text-xs text-neutral-400">
            <Text className="font-semibold text-white">{usd(h.p)}</Text>
            {'  '}
            {new Date(h.t * 1000).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
          </Text>
        ) : (
          <Text className="text-xs text-neutral-500">Drag the chart to see a price</Text>
        )}
      </View>
      <View
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}
        onResponderRelease={() => setHover(null)}
        onResponderTerminate={() => setHover(null)}
      >
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.28} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={area} fill="url(#fill)" />
          <Path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
          {hover != null && <Line x1={x(hover)} x2={x(hover)} y1={0} y2={height} stroke="#7c3aed" strokeWidth={1} />}
        </Svg>
      </View>
    </View>
  )
}
