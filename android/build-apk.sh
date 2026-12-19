#!/usr/bin/env bash
# Build a locally signed preview without Gradle. Requires JDK 17, SDK 35, zip and npm.
set -eu
cd "$(dirname "$0")/.."
export PATH="$JAVA_HOME/bin:${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}:$PATH"
platform=${ANDROID_JAR:-$ANDROID_HOME/platforms/android-35/android.jar}
source=android/app/src/main
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work"/{ui,dex,classes}
npm run build
cp dist/{iceland.jpg,index.html,printer.svg} "$work/ui/"
sed 's/<manifest /<manifest package="ru.local.printapp" /' "$source/AndroidManifest.xml" > "$work/AndroidManifest.xml"
aapt2 compile --dir "$source/res" -o "$work/app.zip"
aapt2 link -I "$platform" --manifest "$work/AndroidManifest.xml" --min-sdk-version 26 --target-sdk-version 35 --version-code 1 --version-name 1.0 -A "$work/ui" -o "$work/base.apk" "$work/app.zip"
javac -encoding UTF-8 -source 17 -target 17 -classpath "$platform" -d "$work/classes" "$source"/java/ru/local/printapp/*.java
d8 --min-api 26 --lib "$platform" --output "$work/dex" "$work"/classes/ru/local/printapp/*.class
zip -qj "$work/base.apk" "$work/dex/classes.dex"
zipalign -f -p 4 "$work/base.apk" "$work/aligned.apk"
keystore=${PRINT_KEYSTORE:-$HOME/.android/print-preview.jks}
if [ ! -f "$keystore" ]; then
    mkdir -p "$(dirname "$keystore")"
    keytool -genkeypair -keystore "$keystore" -storepass android -keypass android -alias preview -keyalg RSA -keysize 2048 -validity 3650 -dname 'CN=Android Debug,O=Android,C=US'
fi
apksigner sign --ks "$keystore" --ks-pass pass:android --out "$work/Print.apk" "$work/aligned.apk"
apksigner verify --verbose "$work/Print.apk"
cp "$work/Print.apk" public/
cp "$work/Print.apk" dist/
