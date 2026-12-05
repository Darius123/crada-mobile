import { getTransactionDecoder, getTransactionEncoder } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useSyncExternalStore } from 'react'

import { device } from './device'

/**
 * One wallet for the whole app. On a Seeker, Seeker Connect talks to Seed Vault, the phone's built-in
 * hardware wallet: keys never leave its secure element. Anywhere else, Mobile Wallet Adapter reaches any
 * Solana wallet app.
 */
type SC = typeof import('@solana-mobile/seeker-connect-react-native')
let sc: SC | null = null
try {
  // guarded: a build without the native module must still run
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  sc = require('@solana-mobile/seeker-connect-react-native') as SC
} catch {
  sc = null
}

export type Availability = 'certified' | 'other' | 'none' | 'unknown'
interface State { seeker: { address: string; label?: string } | null; availability: Availability; ready: boolean }
let state: State = { seeker: null, availability: 'unknown', ready: false }
const subs = new Set<() => void>()
const set = (p: Partial<State>) => {
  state = { ...state, ...p }
  subs.forEach((f) => f())
}

let started = false
export async function initWallet() {
  if (started || !sc) return set({ ready: true })
  started = true
  try {
    await sc.SeekerConnect.configure({ identity: { name: 'Crada', uri: 'https://crada.fun', icon: 'crada-icon.png' } })
    const [availability, auth] = await Promise.all([sc.SeekerConnect.walletAvailability().catch(() => 'none' as const), sc.SeekerConnect.restore().catch(() => null)])
    const a = auth?.accounts[0]
    set({ availability, seeker: a ? { address: a.address, label: a.label } : null, ready: true })
  } catch {
    set({ ready: true })
  }
}

export function useCradaWallet() {
  const s = useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state)
  const mwa = useMobileWallet()
  const mwaAddr = mwa.account?.address.toString() ?? null
  const via: 'seeker' | 'wallet' | null = s.seeker ? 'seeker' : mwaAddr ? 'wallet' : null
  return {
    address: s.seeker?.address ?? mwaAddr,
    label: s.seeker ? 'Seed Vault' : mwa.account?.label ?? null,
    via,
    /** The phone's own certified wallet is reachable: lead with "Connect with Seeker". */
    seekerReady: !!sc && (s.availability === 'certified' || device.isSeeker),
    hasSeekerConnect: !!sc,
    availability: s.availability,
    mwa,
    async connectSeeker() {
      if (!sc) throw new Error('Seeker Connect is not in this build')
      const auth = await sc.SeekerConnect.connect()
      const a = auth.accounts[0]
      set({ seeker: a ? { address: a.address, label: a.label } : null })
      return a?.address ?? null
    },
    async connectWallet() {
      await mwa.connect()
    },
    async signInSeeker(statement: string) {
      if (!sc) throw new Error('Seeker Connect is not in this build')
      const r = await sc.SeekerConnect.signIn({ statement })
      set({ seeker: { address: r.address, label: state.seeker?.label } })
      return r
    },
    /** Sign one serialized transaction with this phone's wallet; returns the signed bytes. */
    async signTx(bytes: Uint8Array): Promise<Uint8Array> {
      if (s.seeker && sc) return (await sc.SeekerConnect.signTransactions([bytes]))[0]
      const signed = await mwa.signTransactions(getTransactionDecoder().decode(bytes))
      return new Uint8Array(getTransactionEncoder().encode(signed))
    },
    /** Sign a UTF-8 message; returns the signature (or signed payload) bytes. */
    async signMsg(text: string): Promise<Uint8Array> {
      const bytes = new TextEncoder().encode(text)
      if (s.seeker && sc) return (await sc.SeekerConnect.signMessages([s.seeker.address], [bytes]))[0]
      return await mwa.signMessage(bytes)
    },
    async disconnect() {
      if (s.seeker && sc) {
        await sc.SeekerConnect.disconnect()
        set({ seeker: null })
      } else await mwa.disconnect()
    },
  }
}

export const SeekerConnectButton = sc?.SeekerConnectButton ?? null
