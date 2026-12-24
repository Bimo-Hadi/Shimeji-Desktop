#!/bin/bash
# Bangun APK Rona. Perlu: Node.js, JDK 17 ke atas, Android SDK (build-tools 34 ke atas dan platform 35), dan NDK 27.
#   ./bangun.sh           membuat keluar/rona-polos.apk (belum ditandatangani) dan keluar/rona-uji.apk (tanda tangan sementara, untuk dicoba sendiri)
set -euo pipefail; cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}; BT=$(ls -d "$SDK"/build-tools/3[4-9]* | grep -v rc | sort -V | tail -1); PF=$(ls -d "$SDK"/platforms/android-3[56] | sort -V | head -1); NDK=${NDK:-$(ls -d "$SDK"/ndk/27.* | sort -V | tail -1)}; T=$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin
echo "build-tools $BT, platform $PF, ndk $NDK"; T3=../third; [ -d third ] && T3=third; if [ ! -d $T3/quickjs ]; then T3=third; mkdir -p third; git clone -q --depth 1 --branch v1.3.3 https://github.com/sammycage/plutovg third/plutovg; git clone -q --depth 1 --branch v0.18.0 https://github.com/quickjs-ng/quickjs third/quickjs; fi
./rakit.sh >/dev/null; rm -rf bangunan keluar; mkdir -p bangunan/{kelas,gen,isi/lib} keluar
ABI=${ABI:-"arm64-v8a armeabi-v7a x86_64"}
for a in $ABI; do
  case $a in arm64-v8a) P=aarch64-linux-android26 ;; armeabi-v7a) P=armv7a-linux-androideabi26 ;; x86_64) P=x86_64-linux-android26 ;; esac
  (O=bangunan/$a; mkdir -p $O bangunan/isi/lib/$a; F="-O2 -DNDEBUG -fPIC -fvisibility=hidden -ffunction-sections -fdata-sections -fstack-protector-strong"
   for f in quickjs libregexp libunicode dtoa; do $T/$P-clang $F -D_GNU_SOURCE -DQUICKJS_NG_BUILD -w -I$T3/quickjs -c $T3/quickjs/$f.c -o $O/$f.o & done
   for f in $T3/plutovg/source/*.c; do $T/$P-clang $F -DPLUTOVG_BUILD -DPLUTOVG_BUILD_STATIC -w -I$T3/plutovg/include -I$T3/plutovg/source -c $f -o $O/$(basename $f .c).o & done
   for f in inti android; do $T/$P-clang $F -Wall -Wno-unused-function -Wno-unused-parameter -DPLUTOVG_BUILD_STATIC -I$T3/quickjs -I$T3/plutovg/include -c jni/$f.c -o $O/$f.o & done; wait
   $T/$P-clang -shared -Wl,--gc-sections -Wl,-z,max-page-size=16384 -Wl,--no-undefined -Wl,-soname,librona.so $O/*.o -o bangunan/isi/lib/$a/librona.so -lEGL -lGLESv3 -landroid -llog -lm; $T/llvm-strip --strip-unneeded bangunan/isi/lib/$a/librona.so) &
done; wait; ls -la bangunan/isi/lib/*/
"$BT/aapt2" compile --dir res -o bangunan/res.zip
# $1 = nama, $2 = sumber tambahan, sisanya = pilihan aapt2
rangkai() { local n=$1 x=$2; shift 2; rm -rf bangunan/$n; mkdir -p bangunan/$n/{kelas,gen}; cp AndroidManifest.xml bangunan/$n/; if [ -n "$x" ] && [ -f "$x/manifes.xml" ]; then python3 - bangunan/$n/AndroidManifest.xml "$x/manifes.xml" <<'PY'
import sys
s=open('AndroidManifest.xml',encoding='utf-8').read(); open(sys.argv[1],'w',encoding='utf-8').write(s.replace('</application>',open(sys.argv[2],encoding='utf-8').read()+'    </application>').replace('usesCleartextTraffic="false"','usesCleartextTraffic="true"'))
PY
fi
  "$BT/aapt2" link -o bangunan/$n/dasar.apk -I "$PF/android.jar" --manifest bangunan/$n/AndroidManifest.xml --java bangunan/$n/gen -A rakit bangunan/res.zip --auto-add-overlay "$@"
  javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath "$PF/android.jar" -classpath "$BT/core-lambda-stubs.jar" -Xlint:-options -d bangunan/$n/kelas $(find bangunan/$n/gen src $x -name '*.java')
  "$BT/d8" --release --min-api 26 --lib "$PF/android.jar" --output bangunan/$n $(find bangunan/$n/kelas -name '*.class'); cp bangunan/$n/dasar.apk bangunan/$n/semua.apk; (cd bangunan/$n && zip -q -X ../$n/semua.apk classes.dex); (cd bangunan/isi && zip -q -X -r ../$n/semua.apk lib); "$BT/zipalign" -f -p 4 bangunan/$n/semua.apk keluar/$n.apk; }
rangkai rona-polos ""; [ -d uji-hp ] && rangkai rona-uji uji-hp --debug-mode || cp keluar/rona-polos.apk keluar/rona-uji.apk
K=bangunan/uji.jks; keytool -genkeypair -keystore $K -storepass ronauji -keypass ronauji -alias uji -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Rona uji" >/dev/null 2>&1; "$BT/apksigner" sign --ks $K --ks-pass pass:ronauji keluar/rona-uji.apk; "$BT/apksigner" verify --print-certs keluar/rona-uji.apk | head -2; ls -la keluar
