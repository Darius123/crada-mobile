import '../global.css'

import { IBMPlexMono_400Regular, IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono'
import { PublicSans_400Regular, PublicSans_500Medium, PublicSans_600SemiBold, PublicSans_700Bold } from '@expo-google-fonts/public-sans'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router/stack'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect } from 'react'

import { AppProviders } from '@/features/core/data-access/app-providers'
import { setTheme } from '@/features/shell/data-access/use-theme'
import { initWallet } from '@/lib/wallet'
import { PeekHost } from '@/terminal/peek'
import { T } from '@/terminal/theme'

// Crada is black-only: lock the dark theme.
setTheme('dark')
SplashScreen.preventAutoHideAsync().catch(() => undefined)
initWallet()

export default function Layout() {
  const [loaded, error] = useFonts({
    PublicSans_400Regular,
    PublicSans_500Medium,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
  })
  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => undefined)
  }, [loaded, error])
  if (!loaded && !error) return null

  return (
    <AppProviders>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: T.ground }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="market/[venue]/[id]" />
        <Stack.Screen name="coin/[id]" />
        <Stack.Screen name="trader/[address]" />
        <Stack.Screen name="trade/[address]" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="tools" />
      </Stack>
      <PeekHost />
    </AppProviders>
  )
}
