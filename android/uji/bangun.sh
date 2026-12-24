#!/bin/sh
# bangun alat uji untuk komputer ini. AMAN=1 = dengan pemeriksa memori
set -e; cd "$(dirname "$0")"; T=${PIHAK:-../../third}; [ -d $T/quickjs ] || T=../third; O=/tmp/ujiobj${AMAN}; mkdir -p $O; S="-O2"; [ -n "$AMAN" ] && S="-O1 -g -fsanitize=address,undefined -fno-sanitize-recover=undefined -fno-omit-frame-pointer"
for f in quickjs libregexp libunicode dtoa; do [ $O/$f.o -nt $T/quickjs/$f.c ] || gcc -O2 -DNDEBUG -D_GNU_SOURCE -DQUICKJS_NG_BUILD -w -I$T/quickjs -c $T/quickjs/$f.c -o $O/$f.o; done
for f in $T/plutovg/source/*.c; do b=$(basename $f .c); [ $O/$b.o -nt $f ] || gcc -O2 -DNDEBUG -DPLUTOVG_BUILD -DPLUTOVG_BUILD_STATIC -w -I$T/plutovg/include -I$T/plutovg/source -c $f -o $O/$b.o; done
gcc $S -w -DUJI -DPLUTOVG_BUILD_STATIC -I$T/quickjs -I$T/plutovg/include -I../jni ../jni/inti.c uji.c $O/*.o -o ${1:-/tmp/uji} -lEGL -lGLESv2 -lm -lpthread
