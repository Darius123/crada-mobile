#!/bin/zsh
# Build the signed release APK -> store/crada-<version>.apk
# Needs ~/.crada-keys/crada-mobile.env (keystore path + passwords) and ~8 GB free disk.
set -e
cd "$(dirname "$0")/.."
KEYS=~/.crada-keys/crada-mobile.env
[ -f $KEYS ] || { echo "Missing $KEYS (restore it from the crada-keys.dmg backup)"; exit 1; }
FREE=$(df -g / | awk 'NR==2 {print $4}')
[ "$FREE" -ge 6 ] || { echo "Only ${FREE} GB free; the build needs about 8 GB."; exit 1; }
set -a; . $KEYS; set +a
VERSION=$(node -p "require('./app.json').expo.version")
npx expo prebuild --platform android --no-install >/dev/null
(cd android && EXPO_PUBLIC_API_URL=https://crada.fun NODE_ENV=production ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a)
cp android/app/build/outputs/apk/release/app-release.apk "store/crada-$VERSION.apk"
echo "Built store/crada-$VERSION.apk"
