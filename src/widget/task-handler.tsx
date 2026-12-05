import type { WidgetTaskHandlerProps } from 'react-native-android-widget'

import { API_URL } from '@/lib/api'
import { brief } from '@/lib/brief'
import type { Signal } from '@/lib/terminal-api'
import { MoversWidget, type WidgetRow } from './movers-widget'

async function rows(): Promise<WidgetRow[] | null> {
  try {
    const r = await fetch(`${API_URL}/api/mobile/t/signals`)
    if (!r.ok) return null
    const { signals } = (await r.json()) as { signals: Signal[] }
    return signals
      .filter((s) => s.kind === 'move' && !s.thin)
      .sort((a, b) => Math.abs(b.size) - Math.abs(a.size))
      .slice(0, 3)
      .map((s) => {
        const b = brief(s)
        return { title: s.title.replace(/^Will /, '').replace(/\?$/, ''), text: b.text, value: b.value ?? '', up: !!b.up }
      })
  } catch {
    return null
  }
}

export async function widgetTaskHandler({ widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return
  const d = new Date()
  renderWidget(<MoversWidget rows={await rows()} updated={`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`} />)
}
