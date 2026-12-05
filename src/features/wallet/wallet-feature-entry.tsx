import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Image, Text, View } from 'react-native'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet

  return (
    <ShellUiPage>
      {account ? (
        <WalletFeatureConnected account={account} wallet={wallet} />
      ) : (
        <View className="flex-1 justify-center gap-6 py-10">
          <Image source={require('../../../assets/images/crada-wordmark.png')} style={{ width: 140, height: 41 }} resizeMode="contain" />
          <View className="gap-2">
            <Text className="text-2xl font-semibold text-white">Connect your wallet</Text>
            <Text className="leading-5 text-neutral-400">
              See your balance, your .skr name and Seeker status, and verify your address with Crada. Crada never holds your funds or keys.
            </Text>
          </View>
          <WalletUiConnectButton connect={connect} size="lg">
            Connect Wallet
          </WalletUiConnectButton>
        </View>
      )}
    </ShellUiPage>
  )
}
