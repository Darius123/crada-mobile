import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Linking, Pressable, View } from 'react-native'

import { formatError } from '@/features/wallet/util/format-error'
import { pct, shortDate, usdK } from '@/lib/tformat'
import { explorerTx, useFund, usePmMarkets, useQuote, useTrade, type PmMarket } from '@/lib/trade'
import { useCradaWallet } from '@/lib/wallet'
import { haptic } from '@/terminal/motion'
import { Screen } from '@/terminal/shell'
import { T } from '@/terminal/theme'
import { Btn, Card, GapStrip, Kpis, Note, Num, Seg, SidePick, Skeleton, TitleRow, Txt } from '@/terminal/ui'

/** One row in a list of Crada's pm-AMM markets. */
export function PmRow({ m, first }: { m: PmMarket; first?: boolean }) {
  const router = useRouter()
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/trade/[address]', params: { address: m.address } })}
      style={{ paddingVertical: 10, borderTopWidth: first ? 0 : 1, borderColor: T.rule, gap: 4 }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
        <Txt w={500} numberOfLines={1} style={{ flex: 1 }}>{m.name}</Txt>
        <Num w={500}>{pct(m.price)}</Num>
      </View>
      {m.fair != null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}><GapStrip market={m.price} fair={m.fair} /></View>
          <Num size={12} color={T.accentInk}>fair {pct(m.fair)}</Num>
        </View>
      ) : null}
    </Pressable>
  )
}

export function TradeScreen() {
  const { address } = useLocalSearchParams<{ address: string }>()
  const router = useRouter()
  const w = useCradaWallet()
  const q = usePmMarkets()
  const fund = useFund()
  const trade = useTrade()
  const [side, setSide] = useState<'yes' | 'no'>('yes')
  const [amt, setAmt] = useState(25)
  const [done, setDone] = useState<{ sig: string; text: string } | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const m = q.data?.markets.find((x) => x.address === address)
  const me = q.data?.wallet
  const pos = me?.positions.find((p) => p.market === address)
  const quote = useQuote(address, side, amt)
  const shares = quote.data ?? 0
  const busy = trade.isPending || fund.isPending

  const run = async (action: Parameters<typeof trade.mutateAsync>[0]['action'], text: string) => {
    setErr(null)
    setDone(null)
    try {
      const r = await trade.mutateAsync({ market: address, action })
      haptic.ok()
      setDone({ sig: r.signature, text })
    } catch (e) {
      haptic.warn()
      setErr(formatError(e))
    }
  }

  const crumb = <Txt numberOfLines={1}><Txt color={T.faint}>Edge / </Txt><Txt w={600}>Trade</Txt></Txt>
  if (!m) {
    return (
      <Screen crumb={crumb} back tape={false}>
        {q.isPending ? <Skeleton rows={6} /> : <Txt color={T.muted}>This market is no longer listed.</Txt>}
      </Screen>
    )
  }

  return (
    <Screen crumb={crumb} back tape={false} onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <TitleRow title={m.name} />
      <Kpis items={[
        { l: 'YES', v: pct(m.price, 1) },
        ...(m.fair != null ? [{ l: 'Crada fair', v: pct(m.fair, 1), accent: true }] : []),
        { l: 'Pool', v: usdK(m.liquidity) },
        { l: 'Closes', v: shortDate(m.endTs) },
      ]} />

      {m.resolved ? (
        <Card title="Settled">
          <Txt>Resolved <Txt w={600} color={m.winner === 'yes' ? T.pos : T.neg}>{m.winner?.toUpperCase()}</Txt></Txt>
          {pos && ((m.winner === 'yes' && pos.yes > 0) || (m.winner === 'no' && pos.no > 0)) ? (
            <View style={{ marginTop: 12 }}>
              <Btn wide primary disabled={busy} label={busy ? <ActivityIndicator color="#fff" /> : 'Claim winnings'} onPress={() => run({ kind: 'claim' }, 'Winnings claimed.')} />
            </View>
          ) : null}
        </Card>
      ) : (
        <Card title="Trade" meta="devnet">
          <View style={{ gap: 12 }}>
            <SidePick
              value={side}
              onChange={(k) => setSide(k as 'yes' | 'no')}
              items={[
                { key: 'yes', label: <Txt color={side === 'yes' ? T.text : T.muted}>YES <Num>{Math.round(m.price * 100)}¢</Num></Txt> },
                { key: 'no', label: <Txt color={side === 'no' ? T.text : T.muted}>NO <Num>{Math.round((1 - m.price) * 100)}¢</Num></Txt> },
              ]}
            />
            <Seg items={[[5, '$5'], [25, '$25'], [100, '$100']]} value={amt} onChange={setAmt} />
            <Num color={T.muted}>{quote.data == null ? '…' : `${shares.toFixed(1)} ${side.toUpperCase()} · avg ${Math.round((amt / shares) * 100)}¢ · pays ${usdK(shares)} if right`}</Num>
            {!w.address ? (
              <Btn wide primary label="Connect wallet to trade" onPress={() => router.navigate('/wallet')} />
            ) : me && me.usdc < amt ? (
              <Btn wide primary disabled={busy} label={fund.isPending ? <ActivityIndicator color="#fff" /> : 'Get 1,000 test USDC'} onPress={() => { setErr(null); fund.mutate(undefined, { onError: (e) => setErr(formatError(e)) }) }} />
            ) : (
              <Btn wide primary disabled={busy || !me} label={trade.isPending ? <ActivityIndicator color="#fff" /> : `Buy ${side.toUpperCase()} for $${amt}`} onPress={() => run({ kind: 'buy', side, usdc: amt }, `Bought ${shares.toFixed(1)} ${side.toUpperCase()}.`)} />
            )}
            {me ? <Num size={12} color={T.faint}>{me.usdc.toLocaleString('en-US', { maximumFractionDigits: 2 })} test USDC · {me.sol.toFixed(3)} SOL</Num> : null}
          </View>
        </Card>
      )}

      {done ? (
        <Pressable onPress={() => Linking.openURL(explorerTx(done.sig))} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Txt color={T.pos}>{done.text} <Txt color={T.accentInk}>View on explorer →</Txt></Txt>
        </Pressable>
      ) : null}
      {err ? <Txt size={12} color={T.neg}>{err}</Txt> : null}

      {pos && !m.resolved ? (
        <Card title="Your position">
          {(['yes', 'no'] as const).filter((s) => pos[s] > 0.000001).map((s, i) => {
            const p = s === 'yes' ? m.price : 1 - m.price
            return (
              <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: T.rule }}>
                <View style={{ flex: 1 }}>
                  <Num w={500}>{pos[s].toFixed(2)} {s.toUpperCase()}</Num>
                  <Num size={12} color={T.faint}>worth {usdK(pos[s] * p)}</Num>
                </View>
                <Btn label="Sell all" disabled={busy} onPress={() => run({ kind: 'sell', side: s, shares: pos[s] }, `Sold ${s.toUpperCase()}.`)} />
              </View>
            )
          })}
        </Card>
      ) : null}

      <Card title="How it settles">
        <Txt color={T.muted}>{m.rule}</Txt>
      </Card>
      <Note>Devnet test money on PREDICT&apos;s pm-AMM. Your wallet signs every trade; Crada never holds your keys.</Note>
    </Screen>
  )
}
