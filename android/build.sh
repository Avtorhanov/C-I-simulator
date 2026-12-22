#!/usr/bin/env bash
# Сборка APK без Gradle и Android Studio. Ubuntu / Debian:
#   apt-get install aapt apksigner zipalign dalvik-exchange libandroid-23-java openjdk-21-jdk-headless
# Подпись: KEYSTORE=путь KEYSTORE_PASS=пароль bash android/build.sh
# Ключ в репозиторий не кладём. Обновление поверх старой версии ставится, только если ключ тот же.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${KEYSTORE:?укажите файл ключа}" "${KEYSTORE_PASS:?укажите пароль ключа}"
export KEYSTORE_PASS
SDK=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
VERSION=$(sed -n 's/.*"version": "\([0-9.]*\)".*/\1/p' package.json)
IFS=. read -r A B C <<<"$VERSION"
CODE=$((A*10000+B*100+C))
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T"/{assets/www,classes,res/mipmap-xxxhdpi}
cp -r index.html manifest.webmanifest icons core units android/android.js "$T/assets/www/"
cp -r android/res/. "$T/res/"
cp icons/icon-192.png "$T/res/mipmap-xxxhdpi/icon.png"
cp icons/icon-512.png "$T/res/mipmap-xxxhdpi/icon_art.png"
javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options -bootclasspath "$SDK" -d "$T/classes" $(find android/src -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output="$T/classes.dex" "$T/classes"
aapt package -f -0 arsc -M android/AndroidManifest.xml -S "$T/res" -A "$T/assets" -I "$SDK" \
 --min-sdk-version 24 --target-sdk-version 34 --version-code "$CODE" --version-name "$VERSION" -F "$T/raw.apk"
(cd "$T" && aapt add raw.apk classes.dex >/dev/null)
zipalign -f -p 4 "$T/raw.apk" "$T/aligned.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASS --min-sdk-version 24 --out ci-simulator.apk "$T/aligned.apk"
rm -f ci-simulator.apk.idsig
apksigner verify --verbose ci-simulator.apk | head -5
ls -l ci-simulator.apk
