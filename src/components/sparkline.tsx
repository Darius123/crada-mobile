import Svg, { Polyline } from 'react-native-svg'

export function Sparkline({ data, width = 72, height = 28 }: { data: number[]; width?: number; height?: number }) {
  if (data.length < 2) return <Svg width={width} height={height} />
  const lo = Math.min(...data)
  const hi = Math.max(...data)
  const span = hi - lo || 1
  const pts = data
    .map((v, i) => `${((i / (data.length - 1)) * width).toFixed(1)},${(height - 2 - ((v - lo) / span) * (height - 4)).toFixed(1)}`)
    .join(' ')
  const up = data[data.length - 1] >= data[0]
  return (
    <Svg width={width} height={height}>
      <Polyline points={pts} fill="none" stroke={up ? '#34d399' : '#fb7185'} strokeWidth={1.5} strokeLinejoin="round" />
    </Svg>
  )
}
