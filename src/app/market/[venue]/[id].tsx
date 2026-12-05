import { useLocalSearchParams } from 'expo-router'

import { MarketScreen } from '@/screens/market'

export default function Market() {
  const { venue, id } = useLocalSearchParams<{ venue: string; id: string }>()
  return <MarketScreen key={`${venue}-${id}`} venue={venue === 'kalshi' ? 'kalshi' : 'polymarket'} id={id} />
}
