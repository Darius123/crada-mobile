'use no memo'
import { FlexWidget, TextWidget } from 'react-native-android-widget'

export interface WidgetRow { title: string; text: string; value: string; up: boolean }

const MONO = 'IBMPlexMono_500Medium'
const SANS = 'PublicSans_600SemiBold'

/** Home-screen widget: Crada's three biggest 24h moves. Pure black, purple only on the mark. */
export function MoversWidget({ rows, updated }: { rows: WidgetRow[] | null; updated: string }) {
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', backgroundColor: '#000000', borderRadius: 18, padding: 14, flexDirection: 'column' }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <TextWidget text="CRADA" style={{ fontSize: 12, fontFamily: SANS, color: '#7c3aed', letterSpacing: 0.2 }} />
        <TextWidget text={`Movers · ${updated}`} style={{ fontSize: 11, fontFamily: MONO, color: '#6b6b76' }} />
      </FlexWidget>
      {rows == null ? (
        <TextWidget text="Couldn’t reach Crada." style={{ fontSize: 13, color: '#9a9aa5' }} />
      ) : rows.map((r, i) => (
        <FlexWidget key={i} style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderColor: '#1c1c22' }}>
          <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
            <TextWidget text={r.title} maxLines={1} truncate="END" style={{ fontSize: 14, fontFamily: SANS, color: '#ededf0' }} />
            <TextWidget text={r.text} style={{ fontSize: 11, fontFamily: MONO, color: '#6b6b76' }} />
          </FlexWidget>
          <TextWidget text={r.value} style={{ fontSize: 16, fontFamily: MONO, color: r.up ? '#3fc07a' : '#e5484d', marginLeft: 10 }} />
        </FlexWidget>
      ))}
    </FlexWidget>
  )
}
