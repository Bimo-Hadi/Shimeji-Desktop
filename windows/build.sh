#!/bin/sh
# Bangun Rona.exe dari sumber. Perlu: node, python3 dengan paket ziglang.
set -e; cd "$(dirname "$0")"; ZIG="python3 -m ziglang"; T3=../third; [ -d third ] && T3=third; J=../rona/js; [ -d $J ] || J=../js; rm -f kos-*.bin; node bake.js $J .
cat $J/m.js $J/mesh.js $J/gl.js $J/face.js $J/phys.js $J/model.js $J/rona.js $J/husky3d.js $J/kucing3d.js $J/papan3d.js $J/kostum.js $J/expr.js $J/moves.js $J/brain.js $J/boneka.js $J/viral.js $J/husky.js $J/adegan.js $J/kucing.js $J/gantikostum.js $J/jelajah.js $J/ingat.js $J/bahasa.js $J/batas.js $J/overlay.js $J/gov.js native2d.js native.js > app.js
QF="-O2 -DNDEBUG -D_GNU_SOURCE -DQUICKJS_NG_BUILD -fno-sanitize=all -w"; mkdir -p obj
for f in quickjs libregexp libunicode dtoa; do [ obj/$f.o -nt $T3/quickjs/$f.c ] || $ZIG cc -target x86_64-windows-gnu $QF -I$T3/quickjs -c $T3/quickjs/$f.c -o obj/$f.o; done
for f in $T3/plutovg/source/*.c; do b=$(basename $f .c); [ obj/$b.o -nt $f ] || $ZIG cc -target x86_64-windows-gnu -O2 -DNDEBUG -DPLUTOVG_BUILD -DPLUTOVG_BUILD_STATIC -fno-sanitize=all -w -I$T3/plutovg/include -I$T3/plutovg/source -c $f -o obj/$b.o; done
[ -f rona.res ] || $ZIG rc /c65001 /fo rona.res rona.rc || true
R=""; [ -f rona.res ] && R=rona.res
case "$1" in *CATAT*) SUB=console ;; *) SUB=windows ;; esac # tanpa ini Windows membuka jendela hitam di sebelah Rona
$ZIG cc -target x86_64-windows-gnu -O2 -DNDEBUG -DPLUTOVG_BUILD_STATIC -fno-sanitize=all -w $1 -I$T3/quickjs -I$T3/plutovg/include main.c obj/*.o $R -o ${2:-Rona.exe} -municode -s -Wl,--subsystem,$SUB -Wl,--stack,8388608 -lgdi32 -luser32 -lshell32 -lopengl32 -ladvapi32 -lwinhttp
ls -la ${2:-Rona.exe}
