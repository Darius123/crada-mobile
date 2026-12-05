import { useState } from 'react'
import { Pressable, View } from 'react-native'

import { addAlert, removeAlert, useAlerts } from '@/lib/alerts'
import type { Venue } from '@/lib/terminal-api'
import { haptic } from '@/terminal/motion'
import { T } from '@/terminal/theme'
import { Btn, Card, Num, Seg, SidePick, Txt } from '@/terminal/ui'

const c = (p: number) => `${Math.round(p * 100)}¢`

/** Set or clear price alerts for one market. Kept on this phone only. */
export function AlertCard({ venue, market, title, price, open, onDone }: { venue: Venue; market: string; title: string; price: number | null; open: boolean; onDone: () => void }) {
  const mine = useAlerts(market)
  const [dir, setDir] = useState<'above' | 'below'>('above')
  const [step, setStep] = useState(10)
  const [err, setErr] = useState<string | null>(null)
  const level = price == null ? null : Math.min(0.99, Math.max(0.01, price + (dir === 'above' ? step : -step) / 100))

  return (
    <Card title="Alerts" meta={price != null ? `now ${c(price)}` : undefined}>
      {mine.map((a, i) => (
        <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: T.rule }}>
          <Num style={{ flex: 1 }}>{a.dir === 'above' ? '▲ above' : '▼ below'} {c(a.level)}</Num>
          <Pressable hitSlop={12} accessibilityLabel="Remove alert" onPress={() => removeAlert(a.id)}><Txt color={T.muted}>Remove</Txt></Pressable>
        </View>
      ))}
      {open && level != null ? (
        <View style={{ gap: 12, marginTop: mine.length ? 12 : 0 }}>
          <SidePick value={dir} onChange={(k) => setDir(k as 'above' | 'below')} items={[{ key: 'above', label: 'Above' }, { key: 'below', label: 'Below' }]} />
          <Seg items={[[5, '5 pts'], [10, '10 pts'], [20, '20 pts']]} value={step} onChange={setStep} />
          <Btn wide primary label={`Alert me at ${c(level)}`} onPress={async () => {
            setErr(null)
            try {
              await addAlert({ venue, market, title, dir, level })
              haptic.ok()
              onDone()
            } catch (e) {
              setErr((e as Error).message)
            }
          }} />
          {err ? <Txt size={12} color={T.neg}>{err}</Txt> : null}
        </View>
      ) : null}
    </Card>
  )
}
