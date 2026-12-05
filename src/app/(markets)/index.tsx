import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { MarketsFeature } from '@/features/markets/markets-feature'

export default function Markets() {
  const { top } = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, paddingTop: top, backgroundColor: '#000' }}>
      <MarketsFeature />
    </View>
  )
}
