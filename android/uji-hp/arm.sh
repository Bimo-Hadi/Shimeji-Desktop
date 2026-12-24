#!/bin/bash
# bangun alat uji inti di komputer ARM, lalu gambar beberapa adegan dan ukur kecepatannya
O=$1; cd "$(dirname "$0")/../.."; uname -a; lscpu | grep -E "Model name|MHz|Architecture"; sudo apt-get update -qq; sudo apt-get install -y -qq libegl-dev libgles-dev libgl1-mesa-dri libegl-mesa0 gcc >/dev/null 2>&1
mkdir -p third; [ -d third/quickjs ] || { git clone -q --depth 1 --branch v1.3.3 https://github.com/sammycage/plutovg third/plutovg; git clone -q --depth 1 --branch v0.18.0 https://github.com/quickjs-ng/quickjs third/quickjs; }
(cd android && ./rakit.sh) >/dev/null; sh android/uji/bangun.sh /tmp/uji_arm 2>&1 | tail -5; export ASET=$PWD/android/rakit/; cd /tmp
echo "== gambar"; TIAP=60 timeout 200 ./uji_arm gambar 411 914 1 5 8 2>&1 | tail -4; for f in rona_*.raw; do gzip -c $f > $O/$f.gz; done; ls $O | head
echo "== cepat (otak dan fisika)"; timeout 200 ./uji_arm cepat 1080 2400 2.625 51 40 acak 2>&1 | tail -4
echo "== cepat tablet"; timeout 200 ./uji_arm cepat 1600 2560 2.125 52 40 acak 2>&1 | tail -4
