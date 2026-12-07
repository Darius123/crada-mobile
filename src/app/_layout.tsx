import '../global.css'

import { IBMPlexMono_400Regular, IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono'
import { PublicSans_400Regular, PublicSans_500Medium, PublicSans_600SemiBold, PublicSans_700Bold } from '@expo-google-fonts/public-sans'
import { useFonts } from 'expo-font'
import * as Notifications from 'expo-notifications'
import { useRouter, type ErrorBoundaryProps } from 'expo-router'
import { Stack } from 'expo-router/stack'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect } from 'react'
import { AppState, Pressable, Text, View } from 'react-native'

import { AppProviders } from '@/features/core/data-access/app-providers'
import { setTheme } from '@/features/shell/data-access/use-theme'
import { checkAlerts, registerAlerts } from '@/lib/alerts'
import { initWallet } from '@/lib/wallet'
import { PeekHost } from '@/terminal/peek'
import { T } from '@/terminal/theme'

// Crada is black-only: lock the dark theme.
setTheme('dark')
SplashScreen.preventAutoHideAsync().catch(() => undefined)
initWallet()

// A throw inside a tap handler must never close the app. Before the first screen mounts, keep the default
// (fatal) behaviour so a broken start still reports; afterwards log it and keep running.
let mounted = false
const g = globalThis as unknown as { ErrorUtils?: { getGlobalHandler(): (e: unknown, fatal?: boolean) => void; setGlobalHandler(h: (e: unknown, fatal?: boolean) => void): void } }
const defaultHandler = g.ErrorUtils?.getGlobalHandler()
g.ErrorUtils?.setGlobalHandler((e, fatal) => {
  if (!mounted && defaultHandler) return defaultHandler(e, fatal)
  console.error('[crada] caught', e)
})

/** Any screen that fails to render shows this instead of closing the app. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
      <Text style={{ color: '#fff', fontSize: 18, fontWeight: '600' }}>Something went wrong</Text>
      <Pressable onPress={retry} style={{ borderWidth: 1, borderColor: '#7c3aed', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12 }}>
        <Text style={{ color: '#fff', fontSize: 15 }}>Try again</Text>
      </Pressable>
    </View>
  )
}

/** Price alerts: check each minute while open, open the market when a notification is tapped. */
function useAlertLoop() {
  const router = useRouter()
  useEffect(() => {
    registerAlerts().catch(() => undefined)
    const tick = () => { if (AppState.currentState === 'active') checkAlerts().catch(() => undefined) }
    tick()
    const iv = setInterval(tick, 60_000)
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const url = r.notification.request.content.data?.url
      if (typeof url === 'string') router.push(url as never)
    })
    return () => { clearInterval(iv); sub.remove() }
  }, [router])
}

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
  useAlertLoop()
  useEffect(() => { mounted = true }, [])
  if (!loaded && !error) return null

  return (
    <AppProviders>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: T.ground }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="market/[venue]/[id]" />
        <Stack.Screen name="coin/[id]" />
        <Stack.Screen name="trader/[address]" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="tools" />
      </Stack>
      <PeekHost />
    </AppProviders>
  )
}
