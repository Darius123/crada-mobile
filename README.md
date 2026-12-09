# Crada Mobile

**A Bloomberg terminal for prediction markets, built for the Solana Seeker.**

Crada reads every live Polymarket and Kalshi market, flags the ones that are moving or mispriced, and lets you act on it from your phone. Your wallet stays on the phone (Seed Vault on a Seeker), so Crada never holds funds or keys.

**Live on the Solana dApp Store** (search "Crada" on a Seeker) · APK: [latest release](https://github.com/Darius123/crada-mobile/releases/latest) · Web: [crada.fun](https://crada.fun) · Package: `fun.crada.mobile`

<p>
<img src="docs/screens/1-markets.jpg" width="200" alt="Markets">
<img src="docs/screens/3-signals.jpg" width="200" alt="Signals">
<img src="docs/screens/7-crypto.jpg" width="200" alt="Crypto prices from CoinGecko">
<img src="docs/screens/8-widget.jpg" width="200" alt="Home-screen widget">
</p>

## Built for the Long Tail hackathon (from Dec 1, 2026)

Crada started as a web terminal at crada.fun. **Everything in this repo is new and was built from Dec 5, 2026**: it is a separate native Android app (Expo / React Native, scaffolded with `npx solana-mobile@latest create`), not a wrapped website. New since Dec 1:

- The whole native app: Markets, Signals, Traders, Edge, Crypto and Wallet tabs, market, coin and trader pages, all drawn natively.
- Seeker Connect + Mobile Wallet Adapter connect, Sign-in with Solana, `.skr` name and Seeker Genesis Token check.
- On-device price alerts (background task, local notifications) and the "Crada movers" home-screen widget.
- The **Crypto** tab and coin pages built on CoinGecko (Top 50, Solana, Trending, Movers, On-chain pools).
- A mobile API on the Crada server (`/api/mobile/*`) that proxies CoinGecko so no key ships in the APK.
- Published to the Solana dApp Store (approved Dec 2026, v1.0.3).

## What's in the app

| Tab | What it does |
| --- | --- |
| **Markets** | ~440 live Polymarket and Kalshi markets, the most traded in the last 24h, and live signals. |
| **Signals** | Big moves, whale trades, cross-venue gaps and Edge calls in one feed. **Traders** shows the Polymarket leaderboard; follow anyone and see their latest trades. |
| **Edge** | Crada's fair value for every BTC, ETH and SOL market, against the crowd. A slider sets your volatility view. |
| **Crypto** | Prices, charts and stats from CoinGecko. |
| **Wallet** | Connect with Seeker Connect (Seed Vault) or any Mobile Wallet Adapter wallet. Shows your Solana mainnet balance, `.skr` name and Seeker Genesis Token. |

Market pages show chance, price history, order book, rules, and **news impact**: how each outcome moved in the 24h after a headline.

Also:

- **Price alerts.** Set "above" or "below" a level on any market. Alerts live on the phone only and are checked every minute while Crada is open and in the background about every 15 minutes. No account, no push server, no Firebase.
- **Home-screen widget.** "Crada movers" shows the three biggest 24h moves and refreshes every 30 minutes.

## How Solana Mobile is used

- **Seeker Connect** (`@solana-mobile/seeker-connect-react-native`) for one-tap connect, Sign-in with Solana and message signing through the Seed Vault.
- **Mobile Wallet Adapter** (`@wallet-ui/react-native-kit`) for every other wallet; the app picks the right path automatically.
- **Seeker Genesis Token** check and **`.skr`** primary-domain lookup on the Wallet tab.
- **Wallet sign-in for follows.** Following a trader asks the wallet to sign one short message; the server verifies the Ed25519 signature and issues a 30-day session kept on the device.

## How CoinGecko API is used

CoinGecko is the price layer under every crypto number in the app, and it drives Crada's fair-value model:

- **Edge:** the spot price and 90-day realised volatility (from `/coins/{id}/market_chart`) are the inputs to Crada's fair value for every BTC, ETH and SOL prediction market. The gap between that fair value and the crowd's price is the signal.
- **Crypto tab:** Top 50 (`/coins/markets` with sparklines), Solana ecosystem, Trending (`/search/trending`), Movers (`/coins/top_gainers_losers`) and On-chain, the trending Solana pools from GeckoTerminal (`/onchain/networks/solana/trending_pools`).
- **Coin pages:** price chart with a finger scrub (`/coins/{id}/market_chart`, 1D to 1Y), stats (`/coins/{id}`), and the prediction markets that depend on that coin.
- **Market pages:** the underlying coin's price (`/coins/{id}/market_chart/range`) drawn under the market's chance, so you see what moved it.
- **Everywhere else:** the ticker tape and the wallet's USD value (`/simple/price`).

Every screen that shows this data credits it ("Price data by CoinGecko" or "On-chain data provided by GeckoTerminal", with the logo, linked) per the attribution guide.

**No key in the APK.** The app only calls `crada.fun/api/mobile/*`; Crada's server holds the CoinGecko key and caches responses.

## Run it

Needs Node 20+, Android Studio, and an emulator or a Seeker.

```bash
npm install
cp .env.example .env.local   # no keys needed
npx expo run:android
```

To test the wallet flow on an emulator, install Solana Mobile's [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/tree/main/android/fakewallet), open Wallet, tap Connect and approve, then **Verify with Crada** to sign in with Solana.

Or just install the APK from the [latest release](https://github.com/Darius123/crada-mobile/releases/latest).

## Stack

Expo SDK 58 · React Native 0.88 · expo-router · Reanimated · TanStack Query · `@solana/kit` · `expo-notifications` + `expo-background-task` · `react-native-android-widget`.

Server: Next.js on Netlify (the Crada web app), Upstash Redis for follows.

## Releases

| Version | Notes |
| --- | --- |
| **1.0.4** | Big numbers read as $1.02T / $35.4B instead of $1017156.53M; coin pages count every prediction market on the coin; far-off close dates show the year. |
| 1.0.3 | Live on the Solana dApp Store. Terms of Service and Privacy Policy links in the Wallet tab; fixes a crash when opening Wallet from a market page. |
| 1.0.2 | Drops storage and other unused Android permissions. |
| 1.0.1 | Solana mainnet only: removed the network switch (selecting Mainnet crashed 1.0.0) and the devnet pm-AMM test trading, so the app never asks a wallet to sign a transaction. Errors show a "Try again" screen instead of closing the app. |
| 1.0.0 | First release. |

Build the signed APK with `npm run build:release` (needs the release keystore env file).

## Not financial advice

Crada shows data and models, not recommendations.
