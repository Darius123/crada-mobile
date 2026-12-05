import type { Address } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Share, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { useWalletSignIn } from '@/features/wallet/data-access/use-wallet-sign-in'
import { formatError } from '@/features/wallet/util/format-error'
import { api } from '@/lib/api'
import { device } from '@/lib/device'
import { SeekerConnectButton, useCradaWallet } from '@/lib/wallet'
import { haptic, Press } from '@/terminal/motion'
import { Screen } from '@/terminal/shell'
import { T } from '@/terminal/theme'
import { Attribution, Btn, Card, KV, Num, TextSel, Txt } from '@/terminal/ui'

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`

/** A Seeker with Seed Vault glowing inside it; the ring breathes. */
function SeekerArt() {
  const s = useSharedValue(0)
  useEffect(() => {
    s.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.quad) }), -1, true)
  }, [s])
  const ring = useAnimatedStyle(() => ({ opacity: 0.35 + s.value * 0.5, transform: [{ scale: 0.92 + s.value * 0.1 }] }))
  return (
    <View style={{ height: 210, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: 200, height: 200, borderRadius: 100, borderWidth: 1, borderColor: T.accent }, ring]} />
      <Svg width={220} height={210} viewBox="0 0 220 210">
        <Defs>
          <RadialGradient id="g" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#7c3aed" stopOpacity="0.55" />
            <Stop offset="1" stopColor="#7c3aed" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={110} cy={105} r={100} fill="url(#g)" />
        <Rect x={72} y={22} width={76} height={160} rx={16} fill="#0b0b0d" stroke="#3a3a41" strokeWidth={1.5} />
        <Rect x={150} y={62} width={3} height={22} rx={1.5} fill="#3a3a41" />
        <Path d="M110 78 l22 9 v16 c0 15 -9 26 -22 31 c-13 -5 -22 -16 -22 -31 v-16 z" fill="rgba(124,58,237,0.25)" stroke="#b9a0ff" strokeWidth={1.5} />
        <Circle cx={110} cy={101} r={5} fill="#b9a0ff" />
        <Rect x={108.5} y={104} width={3} height={11} rx={1.5} fill="#b9a0ff" />
      </Svg>
    </View>
  )
}

function Chip({ label }: { label: string }) {
  return (
    <View style={{ paddingHorizontal: 10, height: 26, borderRadius: 13, justifyContent: 'center', backgroundColor: T.raised, borderWidth: 1, borderColor: T.border }}>
      <Txt size={12} color={T.muted}>{label}</Txt>
    </View>
  )
}

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ paddingHorizontal: 9, height: 22, borderRadius: 11, justifyContent: 'center', borderWidth: 1, borderColor: color, backgroundColor: 'rgba(255,255,255,0.03)' }}>
      <Txt size={11} w={600} color={color}>{label}</Txt>
    </View>
  )
}

function Connected({ addr }: { addr: string }) {
  const w = useCradaWallet()
  const { cluster, clusters, setCluster } = useAppCluster()
  const a = addr as Address
  const balance = useGetBalance(a)
  const sol = useQuery({ queryKey: ['coin', 'solana', 1], queryFn: () => api.coin('solana', 1), staleTime: 60_000 })
  const skr = useGetPrimarySkrDomain(a).data
  const sgt = useHasSeekerGenesisToken(a).data
  const mwaSignIn = useWalletSignIn({ account: w.mwa.account!, cluster: cluster.id, signIn: w.mwa.signIn })
  const [verified, setVerified] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const name = typeof skr === 'string' ? skr : (skr as { domain?: string } | null | undefined)?.domain ?? null
  const solAmt = balance.data ? Number(balance.data.value) / 1e9 : null
  const price = sol.data?.coin.price ?? null

  return (
    <>
      <View style={{ alignItems: 'center', gap: 10, paddingTop: 8 }}>
        <View style={{ width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(124,58,237,0.18)', borderWidth: 1, borderColor: 'rgba(185,160,255,0.45)' }}>
          <Txt w={700} size={28} color={T.accentInk}>{(name ?? addr).slice(0, 1).toUpperCase()}</Txt>
        </View>
        <Press onPress={() => Share.share({ message: addr })} accessibilityLabel="Share address">
          <Txt w={700} size={22}>{name ?? short(addr)}</Txt>
        </Press>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {w.via === 'seeker' ? <Badge label="Seed Vault" color={T.accentInk} /> : <Badge label={w.label ?? 'Wallet'} color={T.muted} />}
          {sgt ? <Badge label="Genesis ✓" color={T.pos} /> : null}
          <Badge label={cluster.label} color={T.faint} />
        </View>
      </View>

      <Card>
        <Txt size={12} color={T.muted}>Balance</Txt>
        <Num w={500} size={34} style={{ letterSpacing: -1 }}>{solAmt == null ? '—' : `${solAmt.toLocaleString('en-US', { maximumFractionDigits: 4 })} SOL`}</Num>
        {solAmt != null && price != null ? <Num size={13} color={T.muted}>{`≈ $${(solAmt * price).toLocaleString('en-US', { maximumFractionDigits: 2 })}`}</Num> : null}
        <Attribution style={{ marginTop: 6 }} />
      </Card>

      <Card>
        <KV rows={[
          ['Address', <Num key="a" size={12} color={T.muted}>{short(addr)}</Num>],
          ['Network', <TextSel key="n" items={clusters.filter((c) => c.id === 'solana:devnet' || c.id === 'solana:mainnet').map((c) => [c.id, c.label] as [string, string])} value={cluster.id} onChange={(id) => setCluster(id as typeof cluster.id)} />],
        ]} />
      </Card>

      {verified ? (
        <View style={{ alignItems: 'center' }}><Badge label="Verified with Crada ✓" color={T.pos} /></View>
      ) : (
        <Btn
          wide
          accent
          disabled={busy}
          label={busy ? <ActivityIndicator color="#fff" /> : w.via === 'seeker' ? 'Sign in with Seeker' : 'Sign in with Solana'}
          onPress={async () => {
            setErr(null)
            setBusy(true)
            try {
              const statement = 'Sign in to Crada: prediction markets, made easy.'
              if (w.via === 'seeker') await w.signInSeeker(statement)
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
  const run = async (fn: () => Promise<unknown>) => {
    setErr(null)
    setBusy(true)
    try {
      await fn()
      haptic.ok()
    } catch (e) {
      const code = (e as { code?: string }).code
      if (code === 'no-wallet-found') setErr('No Seeker wallet on this phone. Use another wallet below.')
      else if (code !== 'cancelled' && code !== 'authorization-declined') setErr(formatError(e))
    } finally {
      setBusy(false)
    }
  }
  const seekerBtn = w.hasSeekerConnect && SeekerConnectButton ? (
    <SeekerConnectButton enabled={!busy} onPress={() => run(() => w.connectSeeker())} style={{ height: 56, alignSelf: 'stretch' }} />
  ) : null
  const otherBtn = <Btn wide accent={!w.seekerReady} label={busy ? <ActivityIndicator color="#fff" /> : w.seekerReady ? 'Use another wallet' : 'Connect wallet'} onPress={() => run(() => w.connectWallet())} disabled={busy} />

  return (
    <Screen crumb="Wallet" tape={false}>
      {w.address ? <Connected key={w.address} addr={w.address} /> : (
        <>
          <SeekerArt />
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Txt w={700} size={26} lh={32} style={{ letterSpacing: -0.6, textAlign: 'center' }}>{w.seekerReady ? 'Your Seeker is your wallet' : 'Connect a wallet'}</Txt>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              {w.seekerReady ? (
                <>
                  <Chip label="Seed Vault" />
                  <Chip label="Keys stay in hardware" />
                  <Chip label="Approve on device" />
                </>
              ) : (
                <>
                  <Chip label="Any Solana wallet" />
                  <Chip label="Crada never holds funds" />
                </>
              )}
            </View>
          </View>
          <View style={{ gap: 12 }}>
            {w.seekerReady ? (
              <>
                {seekerBtn}
                {otherBtn}
              </>
            ) : (
              <>
                {otherBtn}
                {seekerBtn}
              </>
            )}
            {err ? <Txt size={12} color={T.neg} style={{ textAlign: 'center' }}>{err}</Txt> : null}
          </View>
          <Txt size={12} color={T.faint} style={{ textAlign: 'center' }}>{device.isSeeker ? 'Seeker' : device.model} · Android {device.android}</Txt>
        </>
      )}
    </Screen>
  )
}
