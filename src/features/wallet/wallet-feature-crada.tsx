import { useQuery } from '@tanstack/react-query'
import type { Account, useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'

import { Attribution, Card, PURPLE } from '@/components/ui'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { useWalletSignIn } from '@/features/wallet/data-access/use-wallet-sign-in'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError } from '@/features/wallet/util/format-error'
import { api } from '@/lib/api'
import { usd } from '@/lib/format'

/** SOL balance in dollars, priced by CoinGecko through crada.fun. */
export function WalletFeatureValue({ account }: { account: Account }) {
  const balance = useGetBalance(account.address)
  const sol = useQuery({ queryKey: ['coin', 'solana', '1'], queryFn: () => api.coin('solana', 1), staleTime: 60_000 })
  const lamports = balance.data?.value
  const price = sol.data?.coin.price ?? null
  const value = lamports !== undefined && price != null ? (Number(lamports) / 1e9) * price : null
  const { cluster } = useAppCluster()
  return (
    <Card className="gap-1 p-4">
      <Text className="text-xs text-neutral-500">Value at today's SOL price</Text>
      <Text className="text-2xl font-bold text-white" style={{ fontVariant: ['tabular-nums'] }}>
        {value == null ? '—' : usd(value)}
      </Text>
      <Text className="text-xs text-neutral-500">
        1 SOL = {usd(price)}
        {cluster.id !== 'solana:mainnet' ? ' · test SOL on this network has no real value' : ''}
      </Text>
      <Attribution attribution={sol.data?.attribution} />
    </Card>
  )
}

/** Sign In With Solana: proves the wallet belongs to you, without sending a transaction. */
export function WalletFeatureVerify({ account, wallet }: { account: Account; wallet: ReturnType<typeof useMobileWallet> }) {
  const { cluster } = useAppCluster()
  const signIn = useWalletSignIn({ account, cluster: cluster.id, signIn: wallet.signIn })
  const [done, setDone] = useState<string | null>(null)

  return (
    <Card className="gap-3 p-4">
      <View className="gap-1">
        <Text className="text-lg font-semibold text-white">Verify with Crada</Text>
        <Text className="text-sm leading-5 text-neutral-400">
          Sign a one-time message in your wallet to prove this address is yours. Free: nothing is sent on-chain.
        </Text>
      </View>
      {done ? (
        <View className="gap-1 rounded-xl bg-black p-3">
          <Text className="font-semibold" style={{ color: '#34d399' }}>
            Verified ✓
          </Text>
          <Text className="text-xs text-neutral-400">Signed in to crada.fun as {ellipsify(done)}</Text>
        </View>
      ) : (
        <Pressable
          disabled={signIn.isPending}
          onPress={async () => {
            try {
              const r = await signIn.mutateAsync('Sign in to Crada: prediction markets, made easy.')
              setDone(r.account.address.toString())
            } catch {
              /* shown below */
            }
          }}
          className="items-center rounded-full py-3"
          style={{ backgroundColor: PURPLE, opacity: signIn.isPending ? 0.6 : 1 }}
          accessibilityRole="button"
        >
          {signIn.isPending ? <ActivityIndicator color="#fff" /> : <Text className="font-semibold text-white">Sign in with Solana</Text>}
        </Pressable>
      )}
      {signIn.isError && !done ? <Text className="text-xs text-rose-400">{formatError(signIn.error)}</Text> : null}
    </Card>
  )
}
