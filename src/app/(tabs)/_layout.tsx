import { Tabs } from 'expo-router/js-tabs'

import { Rail } from '@/terminal/shell'
import { T } from '@/terminal/theme'

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <Rail {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: T.ground } }}>
      <Tabs.Screen name="index" options={{ title: 'Markets' }} />
      <Tabs.Screen name="signals" options={{ title: 'Signals' }} />
      <Tabs.Screen name="edge" options={{ title: 'Edge' }} />
      <Tabs.Screen name="crypto" options={{ title: 'Crypto' }} />
      <Tabs.Screen name="wallet" options={{ title: 'Wallet' }} />
    </Tabs>
  )
}
