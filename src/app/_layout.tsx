import '../global.css'

import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { setTheme, useTheme } from '@/features/shell/data-access/use-theme'

// Crada is black-only: lock the dark theme.
setTheme('dark')

export default function Layout() {
  return (
    <AppProviders>
      <AppTabs />
    </AppProviders>
  )
}

function AppTabs() {
  const { backgroundColor, isDark, mutedColor, tintColor } = useTheme()
  const { bottom } = useSafeAreaInsets()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor },
        tabBarActiveTintColor: tintColor,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: mutedColor,
        tabBarStyle: {
          backgroundColor,
          height: 58 + bottom,
          paddingBottom: bottom + 6,
          paddingTop: 6,
          borderTopColor: isDark ? '#1f1f27' : '#E5E7EB',
        },
      }}
    >
      <Tabs.Screen
        name="(markets)"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'stats-chart' : 'stats-chart-outline'} size={size} />
          ),
          title: 'Markets',
        }}
      />
      <Tabs.Screen
        name="prices"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'trending-up' : 'trending-up-outline'} size={size} />
          ),
          title: 'Prices',
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'wallet' : 'wallet-outline'} size={size} />
          ),
          title: 'Wallet',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'settings' : 'settings-outline'} size={size} />
          ),
          title: 'Settings',
        }}
      />
      <Tabs.Screen name="tools" options={{ href: null, title: 'Tools' }} />
    </Tabs>
  )
}
