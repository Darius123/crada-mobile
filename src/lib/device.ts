import { Platform } from 'react-native'

/**
 * Seeker: 6.36" 1200×2670 AMOLED, Android 15 (API 35), arm64.
 * The model check is spoofable; use it for UI only, and the Seeker Genesis Token for anything that matters.
 * (docs.solanamobile.com/recipes/general/detecting-seeker-users)
 */
const c = Platform.constants as unknown as { Model?: string; Brand?: string; Manufacturer?: string; Release?: string; Version?: number }

export const device = {
  isSeeker: Platform.OS === 'android' && c.Model === 'Seeker',
  model: c.Model ?? 'Unknown',
  android: c.Release ?? '',
  api: c.Version ?? 0,
}
