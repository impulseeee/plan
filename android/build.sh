#!/usr/bin/env bash
# Build a signed local APK. Uses JDK 17+, Android SDK 35 and the prebuilt web app.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
: "${ANDROID_HOME:=../android-tools}"
: "${BUILD_TOOLS:=$ANDROID_HOME/build-tools/35.0.0}"
: "${ANDROID_JAR:=$ANDROID_HOME/platforms/android-35/android.jar}"
: "${WEB_DIST:=../planner/dist}"
: "${OUTPUT_DIR:=../android-tools/build}"
: "${KEY_DIR:=../android-tools/signing}"

for tool in aapt2 d8 zipalign apksigner; do
  [[ -x "$BUILD_TOOLS/$tool" ]] || { echo "Missing $BUILD_TOOLS/$tool" >&2; exit 1; }
done
[[ -f "$ANDROID_JAR" && -f "$WEB_DIST/index.html" ]] || { echo "Missing Android SDK 35 or web build" >&2; exit 1; }
mkdir -p "$KEY_DIR" "$OUTPUT_DIR"
temp=$(mktemp -d "$OUTPUT_DIR"/apk.XXXXXXXX)
mkdir -p "$temp"/{classes,dex,generated,web}
# Keep developer downloads, APKs and source archives out of the app bundle.
python3 - "$WEB_DIST" "$temp/web" <<'PY'
from pathlib import Path
import shutil,sys
source, target = map(Path, sys.argv[1:])
types = {'.html', '.js', '.css', '.webp', '.png', '.woff2', '.svg', '.webmanifest', '.json', '.mp3'}
for file in source.rglob('*'):
    if file.suffix in types and file.is_file() and file.name != 'sw.js':
        dest = target / file.relative_to(source)
        dest.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(file, dest)
PY
"$BUILD_TOOLS"/aapt2 compile --dir res -o "$temp/resources.zip"
"$BUILD_TOOLS"/aapt2 link -o "$temp/app.apk" --manifest AndroidManifest.xml \
    -I "$ANDROID_JAR" -A "$temp/web" --java "$temp/generated" "$temp/resources.zip"
mapfile -d '' java_files < <(find src "$temp/generated" -name '*.java' -print0)
java --module jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 \
    -Xlint:-options -bootclasspath "$ANDROID_JAR:$BUILD_TOOLS/core-lambda-stubs.jar" -d "$temp/classes" \
    "${java_files[@]}"
mapfile -d '' class_files < <(find "$temp/classes" -name '*.class' -print0)
"$BUILD_TOOLS"/d8 --min-api 26 --lib "$ANDROID_JAR" --output "$temp/dex" \
    "${class_files[@]}"
zip -qj "$temp/app.apk" "$temp/dex/classes.dex"
"$BUILD_TOOLS"/zipalign -f 4 "$temp/app.apk" "$temp/aligned.apk"

# A new private app key is generated once per local build environment.
if [[ ! -e "$KEY_DIR/local.p12" ]]; then
  python3 -c 'import secrets; print(secrets.token_hex(32))' > "$KEY_DIR/password"
  keytool -genkeypair -keystore "$KEY_DIR/local.p12" -storetype PKCS12 \
      -storepass:file "$KEY_DIR/password" -keyalg RSA -keysize 3072 -validity 10000 \
      -alias shiguang -dname "CN=Shiguang Local Build"
fi
apk="$OUTPUT_DIR/shiguang.apk"
"$BUILD_TOOLS"/apksigner sign --ks "$KEY_DIR/local.p12" --ks-pass "file:$KEY_DIR/password" \
    --ks-key-alias shiguang --v4-signing-enabled false --out "$apk" "$temp/aligned.apk"
"$BUILD_TOOLS"/zipalign -c 4 "$apk"
"$BUILD_TOOLS"/apksigner verify --verbose --print-certs "$apk"
"$BUILD_TOOLS"/aapt2 dump badging "$apk" | sed -n "1,14p"
# Check bundled assets against the actual web build, including hashed JS and CSS paths.
python3 - "$apk" "$temp/web" <<'PYVERIFY'
from pathlib import Path
from zipfile import ZipFile
import re, sys
web = Path(sys.argv[2])
with ZipFile(sys.argv[1]) as apk:
    assert apk.testzip() is None
    assert {'AndroidManifest.xml', 'classes.dex', 'resources.arsc'}.issubset(apk.namelist())
    html = apk.read('assets/index.html').decode('utf-8')
    for url in re.findall(r'(?:href|src)="([^"]+)"', html):
        assert 'assets/' + url.removeprefix('./').lstrip('/') in apk.namelist(), url
    for asset in web.rglob('*'):
        if asset.is_file():
            assert apk.read('assets/' + asset.relative_to(web).as_posix()) == asset.read_bytes()
print('Bundled app files verified.')
PYVERIFY
sha256sum "$apk"
echo "Signed APK: $apk"
