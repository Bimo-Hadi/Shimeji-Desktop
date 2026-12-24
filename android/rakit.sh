#!/bin/sh
# Siapkan bahan aplikasi Android (rona.js, jadwal.js, model 3D, huruf) di folder rakit/.
set -e; cd "$(dirname "$0")"; J=${RONA_JS:-../rona6/js}; WN=../win; [ -d $J ] || { J=../js; WN=../windows; }; [ -d $WN ] || WN=../alat; mkdir -p rakit; rm -f rakit/*; node $WN/bake.js $J rakit >/dev/null; cp $WN/font.ttf rakit/huruf.ttf; cp huruf2.ttf rakit/
cat $J/m.js $J/mesh.js $J/gl.js $J/face.js $J/phys.js $J/model.js $J/rona.js $J/husky3d.js $J/kucing3d.js $J/papan3d.js $J/kostum.js $J/expr.js $J/moves.js $J/brain.js $J/boneka.js $J/viral.js $J/husky.js $J/adegan.js $J/kucing.js $J/gantikostum.js $J/jelajah.js $J/ingat.js $J/bahasa.js $J/batas.js $J/overlay.js $J/gov.js $WN/native2d.js android.js > rakit/rona.js
cat jadwal-awal.js $J/ingat.js jadwal.js > rakit/jadwal.js; ls -la rakit
