import { Stack } from 'expo-router/stack'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiHeaderTitle } from '@/features/shell/ui/shell-ui-page-header'

export default function PricesLayout() {
  const { foregroundColor, navigationHeaderOptions, tintColor } = useTheme()
  return (
    <Stack screenOptions={{ gestureEnabled: true, ...navigationHeaderOptions, contentStyle: { backgroundColor: '#000' } }}>
      <Stack.Screen
        name="index"
        options={{
          headerTitle: () => <ShellUiHeaderTitle foregroundColor={foregroundColor} icon="trending-up" tintColor={tintColor} title="Prices" />,
          title: 'Prices',
        }}
      />
      <Stack.Screen name="[id]" options={{ title: '' }} />
    </Stack>
  )
}
