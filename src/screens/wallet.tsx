import type { Address } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { ActivityIndicator, Image, Linking, Share, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { useWalletSignIn } from '@/features/wallet/data-access/use-wallet-sign-in'
import { formatError } from '@/features/wallet/util/format-error'
import { api } from '@/lib/api'
import { device } from '@/lib/device'
import { SeekerConnectButton, useCradaWallet } from '@/lib/wallet'
import { Glass } from '@/terminal/glass'
import { haptic } from '@/terminal/motion'
import { Screen } from '@/terminal/shell'
import { T } from '@/terminal/theme'
import { Attribution, Btn, Card, KV, Num, TitleRow, Txt } from '@/terminal/ui'

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`
const money = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** Terms + privacy, reachable from inside the app (dApp Store Developer Agreement §2.1). */
function Legal() {
  const link = (label: string, url: string) => (
    <Txt size={12} color={T.muted} onPress={() => Linking.openURL(url).catch(() => undefined)} style={{ textDecorationLine: 'underline' }}>{label}</Txt>
  )
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 12 }}>
      {link('Terms of Service', 'https://crada.fun/terms')}
      <Txt size={12} color={T.muted}>·</Txt>
      {link('Privacy Policy', 'https://crada.fun/privacy')}
    </View>
  )
}

/** This phone, as Crada sees it. The model check is UI-only; the SGT is the proof. */
function DeviceCard({ sgt, seedVault }: { sgt?: boolean; seedVault?: boolean }) {
  return (
    <Glass radius={14} intensity={30} tint="rgba(124,58,237,0.14)" style={{ padding: 16, borderWidth: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(124,58,237,0.25)', borderWidth: 1, borderColor: 'rgba(185,160,255,0.35)' }}>
          <Txt w={700} size={16} color={T.accentInk}>{device.isSeeker ? 'S' : 'A'}</Txt>
        </View>
        <View style={{ flex: 1 }}>
          <Txt w={600} size={15}>{device.isSeeker ? 'Seeker' : device.model}</Txt>
          <Txt size={12} color={T.muted}>Android {device.android}{device.isSeeker || seedVault ? ' · Seed Vault' : ''}</Txt>
        </View>
        {sgt ? (
          <View style={{ paddingHorizontal: 10, height: 24, borderRadius: 12, justifyContent: 'center', backgroundColor: 'rgba(63,192,122,0.15)', borderWidth: 1, borderColor: 'rgba(63,192,122,0.4)' }}>
            <Txt size={11} w={600} color={T.pos}>Genesis verified</Txt>
          </View>
        ) : null}
      </View>
    </Glass>
  )
}

function Connected({ addr }: { addr: string }) {
  const w = useCradaWallet()
  const { cluster } = useAppCluster()
  const a = addr as Address
  const balance = useGetBalance(a)
  const sol = useQuery({ queryKey: ['coin', 'solana', 1], queryFn: () => api.coin('solana', 1), staleTime: 60_000 })
  const skr = useGetPrimarySkrDomain(a).data
  const sgt = useHasSeekerGenesisToken(a).data
  const mwaSignIn = useWalletSignIn({ account: w.mwa.account!, cluster: cluster.id, signIn: w.mwa.signIn })
  const [verified, setVerified] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const solAmt = balance.data ? Number(balance.data.value) / 1e9 : null
  const price = sol.data?.coin.price ?? null
  const name = typeof skr === 'string' ? skr : (skr as { domain?: string } | null | undefined)?.domain ?? null
  const seeker = w.via === 'seeker'

  return (
    <>
      <TitleRow title={name ?? short(addr)} />
      <DeviceCard sgt={sgt} seedVault={seeker} />

      <Card title="Balance" meta={cluster.label}>
        <Num w={500} size={30}>{solAmt == null ? '—' : `${solAmt.toLocaleString('en-US', { maximumFractionDigits: 4 })} SOL`}</Num>
        {solAmt != null && price != null ? <Num color={T.muted}>{money(solAmt * price)}</Num> : null}
        <Attribution style={{ marginTop: 6 }} />
      </Card>

      <Card title="Account">
        <KV rows={[
          ['Address', <Num key="a" size={12} onPress={() => Share.share({ message: addr })}>{short(addr)}</Num>],
          ['Wallet', seeker ? 'Seed Vault' : w.label ?? 'Wallet'],
          ['.skr name', name ?? '—'],
          ['Genesis Token', sgt == null ? '…' : sgt ? 'Held' : 'Not held'],
        ]} />
      </Card>

      {verified ? (
        <Txt w={600} color={T.pos}>Verified ✓</Txt>
      ) : (
        <Btn
          wide
          accent
          disabled={busy}
          label={busy ? <ActivityIndicator color="#fff" /> : seeker ? 'Sign in with Seeker' : 'Sign in with Solana'}
          onPress={async () => {
            setErr(null)
            setBusy(true)
            try {
              const statement = 'Sign in to Crada: prediction markets, made easy.'
              if (seeker) await w.signInSeeker(statement)
              else await mwaSignIn.mutateAsync(statement)
              haptic.ok()
              setVerified(true)
            } catch (e) {
              haptic.warn()
              setErr(formatError(e))
            } finally {
              setBusy(false)
            }
          }}
        />
      )}
      {err ? <Txt size={12} color={T.neg}>{err}</Txt> : null}
      <Btn wide label="Disconnect" onPress={() => w.disconnect().catch(() => undefined)} />
    </>
  )
}

export function WalletScreen() {
  const w = useCradaWallet()
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Seeker Connect's button is a native Compose view: it crashes if measured while this tab is detached. Focus fires
  // before the screen is attached when you jump here from a stacked screen (the header "Connect" pill on a market
  // page), so mount it only once the screen has finished arriving.
  const [onScreen, setOnScreen] = useState(false)
  useFocusEffect(useCallback(() => {
    const t = setTimeout(() => setOnScreen(true), 600)
    return () => {
      clearTimeout(t)
      setOnScreen(false)
    }
  }, []))
  const run = async (fn: () => Promise<unknown>) => {
    setErr(null)
    setBusy(true)
    try {
      await fn()
      haptic.ok()
    } catch (e) {
      const code = (e as { code?: string }).code
      if (code === 'no-wallet-found') setErr('No Seeker wallet on this phone.')
      else if (code !== 'cancelled' && code !== 'authorization-declined') setErr(formatError(e))
    } finally {
      setBusy(false)
    }
  }
  const seekerBtn = onScreen && w.hasSeekerConnect && SeekerConnectButton ? (
    <SeekerConnectButton enabled={!busy} onPress={() => run(() => w.connectSeeker())} style={{ height: 56, alignSelf: 'stretch' }} />
  ) : null
  const otherBtn = (
    <Btn wide accent={!w.seekerReady} disabled={busy} label={busy ? <ActivityIndicator color="#fff" /> : w.seekerReady ? 'Use another wallet' : 'Connect wallet'} onPress={() => run(() => w.connectWallet())} />
  )

  return (
    <Screen crumb="Wallet" tape={false}>
      {w.address ? <Connected key={w.address} addr={w.address} /> : (
        <>
          <Image source={require('../../assets/images/crada-wordmark.png')} style={{ width: 130, height: 38, marginTop: 8 }} resizeMode="contain" />
          <TitleRow title="Connect your wallet" finding="Crada never holds your funds or keys." />
          <DeviceCard />
          {w.seekerReady ? <>{seekerBtn}{otherBtn}</> : <>{otherBtn}{seekerBtn}</>}
          {err ? <Txt size={12} color={T.neg}>{err}</Txt> : null}
        </>
      )}
      <Legal />
    </Screen>
  )
}
