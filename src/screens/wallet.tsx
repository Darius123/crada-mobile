import { useQuery } from '@tanstack/react-query'
import { useMobileWallet, type Account } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { ActivityIndicator, Image, Share, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { useWalletSignIn } from '@/features/wallet/data-access/use-wallet-sign-in'
import { formatError } from '@/features/wallet/util/format-error'
import { api } from '@/lib/api'
import { device } from '@/lib/device'
import { Glass } from '@/terminal/glass'
import { haptic } from '@/terminal/motion'
import { Screen } from '@/terminal/shell'
import { T } from '@/terminal/theme'
import { Attribution, B, Btn, Card, KV, Note, Num, TextSel, TitleRow, Txt } from '@/terminal/ui'

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`
const money = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** This phone, as Crada sees it: a Seeker gets its own treatment. The model check is UI-only; the SGT is the proof. */
function DeviceCard({ sgt, skr }: { sgt?: boolean; skr?: string | null }) {
  const verified = sgt === true
  return (
    <Glass radius={14} intensity={30} tint="rgba(124,58,237,0.14)" style={{ padding: 16, borderWidth: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(124,58,237,0.25)', borderWidth: 1, borderColor: 'rgba(185,160,255,0.35)' }}>
          <Txt w={700} size={16} color={T.accentInk}>{device.isSeeker ? 'S' : 'A'}</Txt>
        </View>
        <View style={{ flex: 1 }}>
          <Txt w={600} size={15}>{device.isSeeker ? 'Seeker' : device.model}</Txt>
          <Txt size={12} color={T.muted}>Android {device.android}{device.api ? ` · API ${device.api}` : ''}{device.isSeeker ? ' · Seed Vault' : ''}</Txt>
        </View>
        {verified ? (
          <View style={{ paddingHorizontal: 10, height: 24, borderRadius: 12, justifyContent: 'center', backgroundColor: 'rgba(63,192,122,0.15)', borderWidth: 1, borderColor: 'rgba(63,192,122,0.4)' }}>
            <Txt size={11} w={600} color={T.pos}>Genesis verified</Txt>
          </View>
        ) : null}
      </View>
      <Txt size={12} lh={17} color={T.muted} style={{ marginTop: 10 }}>
        {verified
          ? `This wallet holds a Seeker Genesis Token${skr ? ` and owns ${skr}` : ''}. Seeker holders get early Edge alerts.`
          : device.isSeeker
            ? 'Connect the wallet on this Seeker to verify its Genesis Token on mainnet.'
            : 'Crada is built for Seeker. On any Android phone, connect a Solana wallet to trade.'}
      </Txt>
    </Glass>
  )
}

function Connected({ account, wallet }: { account: Account; wallet: ReturnType<typeof useMobileWallet> }) {
  const { cluster, clusters, setCluster } = useAppCluster()
  const balance = useGetBalance(account.address)
  const sol = useQuery({ queryKey: ['coin', 'solana', 1], queryFn: () => api.coin('solana', 1), staleTime: 60_000 })
  const skr = useGetPrimarySkrDomain(account.address).data
  const sgt = useHasSeekerGenesisToken(account.address).data
  const signIn = useWalletSignIn({ account, cluster: cluster.id, signIn: wallet.signIn })
  const [verified, setVerified] = useState(false)
  const [busy, setBusy] = useState(false)
  const addr = account.address.toString()
  const solAmt = balance.data ? Number(balance.data.value) / 1e9 : null
  const price = sol.data?.coin.price ?? null
  const name = typeof skr === 'string' ? skr : (skr as { domain?: string } | null | undefined)?.domain ?? null
  const usable = clusters.filter((c) => c.id === 'solana:devnet' || c.id === 'solana:mainnet')

  return (
    <>
      <TitleRow
        title={name ?? short(addr)}
        finding={<>Connected through {account.label ?? 'your wallet'} on <B>{cluster.label}</B>. Crada never holds your funds or keys.</>}
      />
      <DeviceCard sgt={sgt} skr={name} />

      <Card title="Balance" meta={cluster.label}>
        <Num w={500} size={30}>{solAmt == null ? '—' : `${solAmt.toLocaleString('en-US', { maximumFractionDigits: 4 })} SOL`}</Num>
        <Txt color={T.muted}>{solAmt != null && price != null ? `${money(solAmt * price)} at today's SOL price${cluster.id !== 'solana:mainnet' ? ' (test SOL has no real value)' : ''}` : ' '}</Txt>
        <Attribution style={{ marginTop: 6 }} />
      </Card>

      <Card title="Account">
        <KV rows={[
          ['Address', <Num key="a" size={12} onPress={() => Share.share({ message: addr })}>{short(addr)}</Num>],
          ['.skr name', name ?? '—'],
          ['Seeker Genesis Token', sgt == null ? 'checking…' : sgt ? 'Held' : 'Not held'],
          ['Network', <TextSel key="n" items={usable.map((c) => [c.id, c.label] as [string, string])} value={cluster.id} onChange={(id) => setCluster(id as typeof cluster.id)} />],
        ]} />
      </Card>

      <Card title="Verify with Crada">
        <Txt color={T.muted}>Sign a one-time message to prove this address is yours. Free: nothing is sent on-chain.</Txt>
        <View style={{ marginTop: 12 }}>
          {verified ? (
            <Txt w={600} color={T.pos}>Verified ✓ signed in as {short(addr)}</Txt>
          ) : (
            <Btn
              wide
              accent
              disabled={signIn.isPending}
              label={signIn.isPending ? <ActivityIndicator color="#fff" /> : 'Sign in with Solana'}
              onPress={async () => {
                try {
                  await signIn.mutateAsync('Sign in to Crada: prediction markets, made easy.')
                  haptic.ok()
                  setVerified(true)
                } catch {
                  haptic.warn()
                }
              }}
            />
          )}
          {signIn.isError && !verified ? <Txt size={12} color={T.neg} style={{ marginTop: 8 }}>{formatError(signIn.error)}</Txt> : null}
        </View>
      </Card>

      <Btn
        wide
        label={busy ? 'Disconnecting…' : 'Disconnect'}
        disabled={busy}
        onPress={async () => {
          setBusy(true)
          try {
            await wallet.disconnect()
          } finally {
            setBusy(false)
          }
        }}
      />
    </>
  )
}

export function WalletScreen() {
  const wallet = useMobileWallet()
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <Screen crumb="Wallet" tape={false}>
      {wallet.account ? <Connected account={wallet.account} wallet={wallet} /> : (
        <>
          <Image source={require('../../assets/images/crada-wordmark.png')} style={{ width: 130, height: 38, marginTop: 8 }} resizeMode="contain" />
          <TitleRow title="Connect your wallet" finding="Trade Crada's on-chain markets, see your .skr name and Seeker status, and verify your address. Crada never holds your funds or keys." />
          <DeviceCard />
          <Btn
            wide
            accent
            disabled={busy}
            label={busy ? <ActivityIndicator color="#fff" /> : 'Connect wallet'}
            onPress={async () => {
              setErr(null)
              setBusy(true)
              try {
                await wallet.connect()
                haptic.ok()
              } catch (e) {
                setErr(formatError(e))
              } finally {
                setBusy(false)
              }
            }}
          />
          {err ? <Txt size={12} color={T.neg}>{err}</Txt> : null}
          <Note>Uses Mobile Wallet Adapter: Seed Vault on Seeker, or any Solana wallet app.</Note>
        </>
      )}
    </Screen>
  )
}
