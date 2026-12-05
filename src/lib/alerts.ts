import AsyncStorage from '@react-native-async-storage/async-storage'
import * as BackgroundTask from 'expo-background-task'
import * as Notifications from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'
import { useSyncExternalStore } from 'react'

import { API_URL } from './api'
import type { Venue } from './terminal-api'

/**
 * Price alerts that live only on this phone: no accounts, no push server, no Firebase.
 * Checked every minute while Crada is open and by Android's background scheduler (~15 min) when it isn't.
 */
export interface Alert { id: string; venue: Venue; market: string; title: string; dir: 'above' | 'below'; level: number; at: number }

const KEY = 'crada:alerts'
const TASK = 'crada-price-alerts'
let alerts: Alert[] = []
let loaded = false
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

async function load() {
  if (loaded) return alerts
  alerts = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]') as Alert[]
  loaded = true
  emit()
  return alerts
}
async function save(next: Alert[]) {
  alerts = next
  await AsyncStorage.setItem(KEY, JSON.stringify(next))
  emit()
}

export function useAlerts(market?: string) {
  if (!loaded) void load()
  const all = useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => alerts)
  return market ? all.filter((a) => a.market === market) : all
}

export async function addAlert(a: Omit<Alert, 'id' | 'at'>) {
  const perm = await Notifications.requestPermissionsAsync()
  if (!perm.granted) throw new Error('Allow notifications to get alerts.')
  await load()
  await save([...alerts, { ...a, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: Date.now() }])
  await registerAlerts()
}

export async function removeAlert(id: string) {
  await load()
  await save(alerts.filter((a) => a.id !== id))
}

async function priceOf(venue: Venue, market: string): Promise<number | null> {
  const path = `${venue === 'polymarket' ? 'market' : 'kalshi'}/${encodeURIComponent(market)}/history`
  const r = await fetch(`${API_URL}/api/mobile/t/${path}`)
  if (!r.ok) return null
  const h = ((await r.json()) as { history?: { p: number }[] }).history ?? []
  return h.length ? h[h.length - 1].p : null
}

/** Fire and clear every alert whose level has been crossed. Returns how many fired. */
export async function checkAlerts(): Promise<number> {
  const list = await load()
  if (!list.length) return 0
  const fired: string[] = []
  for (const a of list) {
    const p = await priceOf(a.venue, a.market).catch(() => null)
    if (p == null) continue
    if (a.dir === 'above' ? p >= a.level : p <= a.level) {
      fired.push(a.id)
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `${a.dir === 'above' ? '▲' : '▼'} ${Math.round(p * 100)}¢ · ${a.title}`,
          body: `Crossed your ${Math.round(a.level * 100)}¢ alert.`,
          data: { url: `/market/${a.venue}/${encodeURIComponent(a.market)}` },
        },
        trigger: null,
      })
    }
  }
  if (fired.length) await save(alerts.filter((a) => !fired.includes(a.id)))
  return fired.length
}

TaskManager.defineTask(TASK, async () => {
  try {
    await checkAlerts()
    return BackgroundTask.BackgroundTaskResult.Success
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})

export async function registerAlerts() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  })
  await Notifications.setNotificationChannelAsync('default', { name: 'Price alerts', importance: Notifications.AndroidImportance.HIGH })
  if (!(await TaskManager.isTaskRegisteredAsync(TASK))) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 })
}
