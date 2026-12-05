import { Stack } from 'expo-router/stack'

import { T } from '@/terminal/theme'

export default function WalletLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: T.ground } }} />
}
