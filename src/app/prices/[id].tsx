import { useLocalSearchParams } from 'expo-router'

import { CoinFeature } from '@/features/prices/coin-feature'

export default function Coin() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <CoinFeature id={String(id)} />
}
