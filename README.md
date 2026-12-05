# Crada Mobile

**A Bloomberg terminal for prediction markets, built for the Solana Seeker.**

Crada reads every live Polymarket and Kalshi market, flags the ones that are moving or mispriced, and lets you act on it from your phone. Trades are signed by the phone's own wallet (Seed Vault on a Seeker), so Crada never holds funds or keys.

Web: [crada.fun](https://crada.fun) · Package: `fun.crada.mobile`

## What's in the app

| Tab | What it does |
| --- | --- |
| **Markets** | ~440 live Polymarket and Kalshi markets, the most traded in the last 24h, and live signals. |
| **Signals** | Big moves, whale trades, cross-venue gaps and Edge calls in one feed. **Traders** shows the Polymarket leaderboard; follow anyone and see their latest trades. |
| **Edge** | Crada's fair value for every BTC, ETH and SOL market, against the crowd. A slider sets your volatility view. **Trade on Crada** lists Crada's own pm-AMM markets on Solana devnet. |
| **Crypto** | Prices, charts and stats from CoinGecko. |
| **Wallet** | Connect with Seeker Connect (Seed Vault) or any Mobile Wallet Adapter wallet. Shows balance, `.skr` name and Seeker Genesis Token. |

Market pages show chance, price history, order book, rules, and **news impact**: how each outcome moved in the 24h after a headline.

Also:

- **Price alerts.** Set "above" or "below" a level on any market. Alerts live on the phone only and are checked every minute while Crada is open and in the background about every 15 minutes. No account, no push server, no Firebase.
- **Home-screen widget.** "Crada movers" shows the three biggest 24h moves and refreshes every 30 minutes.

## Solana Mobile

- **Seeker Connect** (`@solana-mobile/seeker-connect-react-native`) for one-tap connect, Sign-in with Solana, message signing and transaction signing through the Seed Vault.
- **Mobile Wallet Adapter** (`@wallet-ui/react-native-kit`) for every other wallet; the app picks the right path automatically.
- **Seeker Genesis Token** check and **`.skr`** primary-domain lookup on the Wallet tab.
- **Wallet-signed trading.** On a Crada pm-AMM market, Crada's server builds the transaction, the phone signs it, and the server submits it. Test USDC and gas come from a faucet button, so a judge with Fake Wallet can trade end to end on devnet.
- **Wallet sign-in for follows.** Following a trader asks the wallet to sign one short message; the server verifies the Ed25519 signature and issues a 30-day session kept on the device.

## CoinGecko

CoinGecko powers the crypto side of Crada:

- the **Crypto** tab (prices, market caps, 24h change, charts);
- the spot price and 90-day realised volatility behind **Edge** fair values;
- the ticker tape and the wallet's USD balance;
- settlement of Crada's own pm-AMM markets ("YES if the CoinGecko USD price of BTC falls to $40,000 …").

The CoinGecko key stays on Crada's server; the app only talks to `crada.fun/api/mobile/*`.

## Run it

Needs Node 20+, Android Studio, and an emulator or a Seeker.

```bash
npm install
echo "EXPO_PUBLIC_API_URL=https://crada.fun" > .env.local
npx expo run:android
```

To test wallet flows on an emulator, install Solana Mobile's [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/tree/main/android/fakewallet).

## Stack

Expo SDK 58 · React Native 0.88 · expo-router · Reanimated · TanStack Query · `@solana/kit` · `expo-notifications` + `expo-background-task` · `react-native-android-widget`.

Server: Next.js on Netlify (the Crada web app), Upstash Redis for follows, PREDICT's `@pm-amm/sdk` for on-chain markets.

## Not financial advice

Crada shows data and models, not recommendations. Trading on Crada's own markets uses devnet test money.
