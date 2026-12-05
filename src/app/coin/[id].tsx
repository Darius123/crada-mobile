import { useLocalSearchParams } from 'expo-router'

import { CoinScreen } from '@/screens/coin'

export default function Coin() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <CoinScreen key={id} id={String(id)} />
}
