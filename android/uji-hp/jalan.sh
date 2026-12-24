#!/bin/bash
# dijalankan di emulator: $1 = folder hasil, $2 = lebar, $3 = tinggi, $4 = dpi, $5 = skenario (dasar, ingat, tanya, suara, tahan)
O=$1; W=${2:-1080}; H=${3:-2400}; D=${4:-420}; SK=${5:-dasar}; P=io.github.bimohadi.rona; Q=io.github.bimohadi.ujilain; mkdir -p $O; N0=0
a() { timeout ${T:-60} adb "$@"; }
log() { echo "[$(date +%T)] $*" | tee -a $O/urut.txt; }
foto() { a exec-out screencap -p > $O/$1.png; log "foto $1"; }
bersihlog() { a logcat -d >> /tmp/sebelum.txt 2>/dev/null; a logcat -c; } # catatan sebelum dikosongkan tetap diperiksa di akhir
js() { a shell "am broadcast -a rona.uji --es js \"$1\"" >/dev/null 2>&1; }
hasil() { a logcat -d -s RonaUji 2>/dev/null | grep -v "fps |\|GERAK " | tail -${1:-1}; }
tanya() { js "'TANYA '+($1)"; sleep 0.8; a logcat -d -s RonaUji | grep -o "TANYA .*" | tail -1 | cut -c7- | tr -d '\r'; }
titik() { a shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; a shell cat /sdcard/u.xml > /tmp/u.xml 2>/dev/null; python3 - "$1" <<'PY'
import re,sys
s=open('/tmp/u.xml',encoding='utf-8',errors='replace').read()
for pola in (r'text="'+re.escape(sys.argv[1])+r'"', r'text="[^"]*'+re.escape(sys.argv[1])+r'[^"]*"', r'content-desc="[^"]*'+re.escape(sys.argv[1])+r'[^"]*"'):
    q=[m for m in re.finditer(pola+r'[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',s) if int(m[3])-int(m[1])>4 and int(m[4])-int(m[2])>16]
    if q: m=q[0]; print('%d %d'%((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2)); break
PY
}
gulir() { a shell input swipe $((W*4/100)) $((H*$1/100)) $((W*4/100)) $((H*$2/100)) ${3:-400}; }
ketuk() { local x; for i in 1 2 3; do x=$(titik "$1"); [ -n "$x" ] && break; sleep 1.5; done; log "ketuk '$1' di $x"; [ -n "$x" ] && a shell input tap $x; }
# digulir sampai ketemu, dan sampai cukup tinggi supaya tidak tertutup Rona yang berdiri di bawah
cari() { local i x y; for i in $(seq 1 ${2:-9}); do x=$(titik "$1"); y=${x#* }; [ -n "$x" ] && [ "$y" -lt $((H*66/100)) ] && return 0; [ -n "$x" ] && { [ "$y" = "$yl" ] && return 0; yl=$y; gulir 68 48; sleep 1.2; continue; }; gulir 72 40; sleep 1.2; done; log "tidak ketemu: $1"; return 1; }
tunggu_js() { local i; for i in $(seq 1 ${2:-24}); do [ "$(tanya "$1")" = true ] && return 0; sleep 0.6; done; log "TIDAK TERCAPAI: $1"; return 1; }
# menunggu Rona memulai satu gerakan. HIT dihitung sebelum sesuatu disuruh: catat jawab; dua; tunggu jawab 40
declare -A HIT; hitung() { a logcat -d -s RonaUji | grep -c "GERAK $1"; }
catat() { local g; for g in "$@"; do HIT[$g]=$(hitung $g); done; }
tunggu() { local i; for i in $(seq 1 $(( ${2:-30} * 2 ))); do [ "$(hitung $1)" -gt "${HIT[$1]:-0}" ] && { HIT[$1]=$(hitung $1); return 0; }; sleep 0.35; done; log "TIDAK TERCAPAI: $1"; return 1; }
selesai_bicara() { local i; for i in $(seq 1 60); do case "$(a logcat -d -s RonaUji | grep -o 'GERAK .*' | tail -1 | tr -d '\r')" in "GERAK jawab"|"GERAK pikir"|"GERAK dengar") sleep 0.4 ;; *) return 0 ;; esac; done; log "TIDAK SELESAI BICARA"; }
diam() { js "brain.pinSleep=false;brain.mode='floor';brain.clipY=undefined;brain.setGround();brain.queue=[];brain.bubble=null;brain.sp.roll.snap(0);brain.x=brain.px=(brain.h.bounds().l+brain.h.bounds().r)*${1:-0.5};brain.setAct('diam',{react:1});brain.act.dur=40;brain.act.s=0"; sleep ${2:-3}; }
# titik di badan Rona (piksel layar): kepala, badan, atau sudut kosong jendelanya
badan() { local k; k=$(tanya "[brain.x,brain.y,brain.u].join()"); python3 -c "
x,y,u=map(float,'$k'.split(',')); k=$D/160; print(int((x+u*${1:-0})*k),int((y-u*${2:-0.9})*k))" 2>/dev/null; }
jendela() { a shell dumpsys window windows | tr -d '\r' | awk '/Window #|  Window\{/{n=$0} /mFrame=|frame=/{if(n~/Rona/){print n" "$0; n=""}}' | sed 's/insetsChanged.*//' | head -14; }
# letak tombol + dan - di menu, dihitung dari kotak jendelanya
menuxy() { read PLUS MINUS <<< "$(jendela | grep menu | grep -oE 'rame=\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' | head -1 | tr -c '0-9\n' ' ' | awk -v d=$D '{k=d/160; printf "%d,%d %d,%d", $3-44*k, $4-45*k, $3-161*k, $4-45*k}')"; PLUS=${PLUS/,/ }; MINUS=${MINUS/,/ }; log "tombol + di $PLUS, - di $MINUS"; }
# aplikasi lain sungguhan (UID-nya beda), karena Android 12 ke atas memperlakukan jendela milik aplikasi yang sama lebih longgar
aplikasi() { a shell am start -n $Q/.Layar --es mode "$1" ${2:+--es arah $2} >/dev/null 2>&1; sleep ${3:-4}; }
kabar() { python3 - "$@" > /tmp/kabar.b64 <<'PY'
import sys,json,base64
o=[]; A=sys.argv[1:]
for i in range(0,len(A),4): o.append(dict(number=i//4+1,title=A[i],body='Tanggal: %s\nJam: %s\nUlangi: %s'%(A[i+1],A[i+2],A[i+3]),state='open',created_at='2026-12-01T00:00:00Z',html_url='https://github.com/Bimo-Hadi/Shimeji-Desktop/issues/%d'%(i//4+1),user=dict(login='Bimo-Hadi')))
print(base64.b64encode(json.dumps(o,ensure_ascii=False).encode()).decode())
PY
a shell am broadcast -n $P/.UjiTerima --es kabar "$(cat /tmp/kabar.b64)" >/dev/null; sleep 2; log "$(hasil | cut -c1-400)"; }
simpanan() { a shell am broadcast -n $P/.UjiTerima >/dev/null; sleep 1.2; log "$(hasil | cut -c1-500)"; }
siapkan() {
  a shell wm size ${W}x${H}; a shell wm density $D; a shell settings put system accelerometer_rotation 0; a shell settings put system user_rotation 0; a shell settings put secure show_ime_with_hard_keyboard 1; a shell settings put system screen_off_timeout 1800000; a shell settings put global hide_error_dialogs 1; a shell svc power stayon true; [ -n "$ZONA" ] && a shell "su 0 setprop persist.sys.timezone $ZONA" 2>/dev/null; sleep 3; a logcat -G 16M 2>/dev/null; a logcat -c
  a install -r -g android/keluar/rona-uji.apk 2>&1 | tail -1 | tee -a $O/urut.txt; a install -r android/keluar/uji-lain.apk 2>&1 | tail -1 | tee -a $O/urut.txt; }
tampilkan() { a shell appops set $P SYSTEM_ALERT_WINDOW allow; a shell input keyevent 3; sleep 1; a shell am start -n $P/.Utama >/dev/null; sleep 4; [ -n "$1" ] && foto $1; ketuk "Tampilkan Rona"; sleep 10; }
tutup() {
  a root >/dev/null 2>&1; sleep 3; timeout 30 adb wait-for-device; for n in $(a shell "ls /data/anr 2>/dev/null" | tr -d '\r' | tail -5); do a pull /data/anr/$n /tmp/anr_$n >/dev/null 2>&1; awk '/^----- pid /{p=0;h=$0} /^Cmd line: io.github.bimohadi.rona/{p=1;print h} p' /tmp/anr_$n | head -900 > $O/macet_$n.txt; [ -s $O/macet_$n.txt ] || echo "bukan Rona: $(grep -m1 '^Cmd line' /tmp/anr_$n)" > $O/macet_$n.txt; done
  a shell dumpsys meminfo $P > $O/memori.txt; a shell dumpsys activity services $P > $O/layanan.txt; a shell dumpsys activity exit-info $P > $O/keluar.txt 2>/dev/null; a shell dumpsys window windows > $O/window.txt; touch /tmp/sebelum.txt; cp /tmp/sebelum.txt /tmp/semua.txt; a logcat -d >> /tmp/semua.txt; log "pulih sendiri: $(grep -o 'pulih [0-9]*' /tmp/semua.txt | sort -t' ' -k2 -n | tail -1)"; grep -E "Rona|AndroidRuntime|DEBUG  |libEGL|F libc|Untrusted|ANR in|am_crash|am_anr" /tmp/semua.txt | grep -v "fps |" > $O/logcat.txt; grep "fps |" /tmp/semua.txt > $O/fps.txt; tail -n 40000 /tmp/semua.txt | gzip > $O/logcat_semua.gz; log "selesai, galat: $(grep -cE 'FATAL|ANR in io.github|E AndroidRuntime' $O/logcat.txt), tersangka: $(grep -E 'bingkai tidak lengkap|gagal|GALAT|TypeError|ReferenceError|galat' $O/logcat.txt | sort | uniq -c | sort -rn | head -5)"; }

skenario_dasar() {
  siapkan; a shell am start -n $P/.Utama >/dev/null; sleep 6; foto 01_halaman_izin; tampilkan 02_halaman; foto 03_tampil
  for i in 1 2 3; do gulir 70 20; sleep 2; foto 0$((3+i))_gulir$i; done
  a shell input keyevent 3; sleep 2; js "brain.setAct('lambai',{react:1})"; sleep 2; foto 07_lambai; js "brain.say('halo',4)"; sleep 1.5; foto 08_balon
  log "rekam jalan"; (T=40 a shell screenrecord --time-limit 22 --bit-rate 20000000 /sdcard/a.mp4 &) ; sleep 1; js "brain.setAct('jalan',{to:brain.h.bounds().l+60,react:1})"; sleep 6; js "brain.setAct('jalan2',{react:1})"; sleep 5; js "brain.order('jelajah')"; sleep 13; a pull /sdcard/a.mp4 $O/jalan.mp4 >/dev/null 2>&1
  # menu: ditekan lama di badannya, tidak boleh menutupi Rona
  diam; X=$(badan 0 0.9); log "badan $X"; a shell input swipe $X $X 900; sleep 2; foto 09_menu; log "menu $(jendela | grep menu)"; log "rona $(tanya 'kotak()')"; menuxy; for i in 1 2 3; do a shell input tap $PLUS; sleep 0.7; done; sleep 1.2; foto 10_menu_besar; log "sesudah + tiga kali: $(tanya 'Math.round(brain.scale*100)')%"; for i in 1 2 3 4 5 6 7 8; do a shell input tap $PLUS; sleep 0.5; done; sleep 1.5; foto 11_menu_tertumpuk; a shell dumpsys SurfaceFlinger > $O/sf_tumpuk.txt; log "urutan lapisan: $(grep '^\* Layer' $O/sf_tumpuk.txt | grep -o '(.*Rona.*)' | tr '\n' ' ')"; for i in 1 2 3 4; do a shell input tap $MINUS; sleep 0.5; done; sleep 1; log "sesudah - empat kali: $(tanya 'Math.round(brain.scale*100)')%"; foto 11a_menu_kecil; a shell input tap 5 $((H/2)); sleep 1; js "ukuran(brain.baseH*4.6)"; sleep 2; diam 0.5 2; a shell am broadcast -a rona.uji --ez menu true >/dev/null; sleep 2.5; foto 11b_menu_bertumpuk; a shell input tap 5 $((H/2)); sleep 1; js "ukuran(brain.baseH)"; sleep 1.5
  # tarik dan lempar
  diam; X=$(badan 0 0.9); (T=40 a shell screenrecord --time-limit 12 --bit-rate 20000000 /sdcard/b.mp4 &); sleep 1; a shell input swipe $X $((W*3/10)) $((H*35/100)) 700; sleep 0.4; foto 12_dilempar; sleep 3; X=$(badan 0 0.9); a shell input swipe $X $((W*8/10)) $((H*30/100)) 180; sleep 9; a pull /sdcard/b.mp4 $O/tarik.mp4 >/dev/null 2>&1; foto 13_sesudah
  a shell am broadcast -a rona.uji --es cubit 1.8 >/dev/null; sleep 2.5; foto 14_cubit; log "$(hasil 2)"; js "ukuran(brain.baseH)"; sleep 1
  # mengetik di aplikasi lain
  aplikasi ketik tegak; diam 0.5 2; foto 15_aplikasi; ketuk "ketik di sini"; sleep 4; foto 16_papan_ketik; log "kotak rona dengan papan ketik $(tanya 'kotak()')"; bersihlog; X=$(python3 -c "k=[float(v) for v in '$(tanya 'kotak()')'.split(',')]; print(int((k[0]+k[2])/2),int(k[1]*.7+k[3]*.3))"); a shell "(input tap $((W*15/100)) $((H*45/100)) &); sleep 0.15; (input tap $((W*20/100)) $((H*45/100)) &); sleep 0.15; (input tap $((W*85/100)) $((H*45/100)) &); sleep 0.15; (input tap $((W*82/100)) $((H*45/100)) &); sleep 0.15; (input tap $((W*17/100)) $((H*45/100)) &); sleep 0.15; (input tap $((W*88/100)) $((H*45/100)) &); sleep 0.9; input tap $X"; foto 17_mengalah; log "tembus: badan $X, $(a logcat -d -s RonaUji | grep SAMPAI | tail -6 | cut -c30- | tr '\n' ' ')"; log "ditolak sistem: $(a logcat -d | grep 'ntrusted touch' | cut -c1-400 | tail -2)"
  sleep 4; foto 18_padat_lagi; bersihlog; X=$(python3 -c "k=[float(v) for v in '$(tanya 'kotak()')'.split(',')]; print(int((k[0]+k[2])/2),int(k[1]*.7+k[3]*.3))"); a shell input tap $X; sleep 1; log "ketuk badan waktu padat ($X) sampai ke aplikasi: $(a logcat -d -s RonaUji | grep -c SAMPAI)"; a shell input tap $((W/2)) $((H*20/100)); sleep 0.5; log "ketuk di luar sampai ke aplikasi: $(a logcat -d -s RonaUji | grep -c SAMPAI)"; a shell input keyevent 4; sleep 3; foto 19_papan_tertutup
  # sudut kosong jendelanya: Rona minggir
  diam 0.5 3; K0=$(tanya 'Math.round(brain.x)'); X=$(python3 -c "k=[float(v) for v in '$(tanya 'kotak()')'.split(',')]; print(int(k[0]+6),int(k[1]+6))"); a shell input tap $X; sleep 3; log "sudut $X: x $K0 -> $(tanya 'Math.round(brain.x)')"
  # layar penuh
  aplikasi penuh "" 5; foto 20_layar_penuh; log "tampil waktu layar penuh: $(jendela | grep -c 'Rona [0-5]' ) jendela, $(a logcat -d -s RonaUji | tail -1 | cut -c30-90)"; a shell input keyevent 3; sleep 5; foto 21_kembali
  # miring
  T0=$(date +%s%N); a shell am start -n $Q/.Layar --es mode ketik --es arah miring >/dev/null 2>&1; for i in $(seq 1 80); do R=$(a shell dumpsys window displays | grep -m1 -o 'mCurrentRotation=ROTATION_[0-9]*' | tr -d '\r'); [ -n "$R" ] && [ "$R" != "mCurrentRotation=ROTATION_0" ] && break; sleep 0.3; done; T1=$(date +%s%N); N1=$(a logcat -d -s RonaUji | grep -c 'fps |'); for i in $(seq 1 120); do [ "$(a logcat -d -s RonaUji | grep -c 'fps |')" -gt $((N1+1)) ] && break; sleep 0.3; done; log "berputar dalam $(( (T1-T0)/1000000 )) ms, bergerak lagi $(( ($(date +%s%N)-T1)/1000000 )) ms kemudian"; sleep 4; foto 22_miring; js "brain.setAct('lambai',{react:1})"; sleep 2; foto 23_miring_lambai; diam 0.5 2; X=$(badan 0 0.9); a shell input swipe $X $X 900; sleep 2.5; foto 24_miring_menu; log "menu $(jendela | grep menu)"; log "rona $(tanya 'kotak()')"; a shell dumpsys SurfaceFlinger > $O/sf_menu.txt; a shell dumpsys window windows > $O/window_menu.txt; a shell input tap 5 $((W/2)); sleep 1; diam 0.12 2; X=$(badan 0 0.9); a shell input swipe $X $X 900; sleep 2.5; foto 25_miring_menu2; a shell input tap $((H-5)) $((W/2)); sleep 1
  js "coba(JSON.stringify({judul:'Seminar proposal skripsi',isi:'Tanggal: 2026-12-28\nJam: 09.00'}))"; sleep 6; foto 26_miring_papan; a shell settings put system user_rotation 1; a shell am start -n $P/.Utama >/dev/null; sleep 9; foto 27_miring_halaman; a shell input swipe $((H*5/100)) $((W*80/100)) $((H*5/100)) $((W*20/100)) 400; sleep 2; foto 28_miring_halaman2
  a shell settings put system user_rotation 3; sleep 7; foto 29_miring_balik; a shell settings put system user_rotation 0; sleep 7; foto 30_tegak_lagi
  # semua perintah menu
  a shell input keyevent 3; for n in 1 12 17 3 11 13 16 4 15 10 5 7 7 18 6 6 8 8 14 14 19 19 9 96 90 92 92 95 95 2; do a shell am broadcast -a rona.uji --ei suruh $n >/dev/null; sleep 3; done; foto 31_perintah; log "sesudah semua perintah: $(a logcat -d -s RonaUji | grep 'fps |' | tail -1 | cut -c34-)"
  # layar mati lalu hidup
  a shell input keyevent 26; sleep 5; a shell input keyevent 26; sleep 1; a shell wm dismiss-keyguard; sleep 4; foto 32_bangun; log "bangun: $(jendela | grep -c 'Rona [0-5]')"
  # bahasa Inggris
  a shell am start -n $P/.Utama >/dev/null; sleep 3; for i in 1 2 3 4 5 6 7; do x=$(titik English); [ -n "$x" ] && break; gulir 75 20 300; sleep 1.5; done; ketuk English; sleep 3; foto 33_inggris; for i in 1 2 3; do x=$(titik "Technical info"); [ -n "$x" ] && break; gulir 75 20 300; sleep 1.5; done; ketuk "Technical info"; sleep 3; gulir 75 10 300; sleep 2; foto 34_info; ketuk Indonesia; sleep 2; tutup; }

skenario_ingat() {
  siapkan; tampilkan; hari() { a shell date +%F -d @$(( $(a shell date +%s | tr -d '\r') + ${1:-0} )) | tr -d '\r'; }; jam() { a shell date +%H.%M -d @$(( $(a shell date +%s | tr -d '\r') + $1 )) | tr -d '\r'; }; detik() { a shell date +%S | tr -d '\r' | sed 's/^0//'; }
  kabar "Seminar proposal skripsi" "$(hari 86400)" "09.00" Tidak "Kontrol kontaminasi kultur" "$(hari 259200)" "14.30" "Tiap minggu" "Minum air" "$(hari)" "$(jam 7200)" "Tiap hari"; foto 01_daftar; a shell input swipe $((W/2)) $((H*75/100)) $((W/2)) $((H*45/100)) 300; sleep 1.5; foto 02_daftar
  a shell input keyevent 3; a shell svc wifi disable; a shell svc data disable; diam 0.3 1
  # 1. Rona sedang kelihatan: dia yang menancapkan papannya tepat waktu
  while [ $(detik) -gt 25 ]; do sleep 2; done; J1=$(jam 60); log "pengingat pertama $J1"; kabar "Presentasi kasus RS Beeonic" "$(hari 60)" "$J1" Tidak; while [ $(detik) -gt 20 ] || [ "$(jam 0)" != "$J1" ]; do sleep 1; done; sleep 7; foto 03_papan; log "$(a logcat -d -s RonaUji | grep 'fps |' | tail -1 | cut -c34-160)"; log "notifikasi: $(a shell dumpsys notification --noredact | grep -c 'pkg=io.github.bimohadi.rona.*tag=1@')"; X=$(tanya '(()=>{const s=brain.r.mats.sign||null;const w=[];for(let y=0;y<5;y+=0.25)for(let x=-4;x<4;x+=0.25)if(brain.hit(brain.x+x*brain.u,brain.y-y*brain.u)===\"papan\")w.push([x,y]);return w.length?w[w.length>>1].join():\"\"})()'); log "papan di $X"; if [ -n "$X" ]; then X=$(badan ${X%,*} ${X#*,}); a shell input tap $X; fi; sleep 2.5; foto 04_dijawab; simpanan
  # 2. Rona disembunyikan, layar mati: notifikasi berbunyi dan Rona keluar begitu layar dibuka
  a shell am start -n $P/.Utama >/dev/null; sleep 3; for i in 1 2 3; do x=$(titik "Sembunyikan Rona"); [ -n "$x" ] && break; a shell input swipe $((W/2)) $((H*30/100)) $((W/2)) $((H*80/100)) 300; sleep 1.5; done; for i in 1 2 3; do ketuk "Sembunyikan Rona"; sleep 3; [ -z "$(titik "Sembunyikan Rona")" ] && break; log "ketukannya kena jendela Rona, diulang"; done; foto 05_disembunyikan; simpanan; while [ $(detik) -gt 20 ]; do sleep 2; done; J1=$(jam 60); log "pengingat kedua $J1"; kabar "Ganti medium sel" "$(hari 60)" "$J1" "Tiap hari" "Kirim laporan QC" "$(hari 60)" "$J1" Tidak; a shell input keyevent 26; sleep 2; log "layar: $(a shell dumpsys power | grep -o 'mWakefulness=[A-Za-z]*' | head -1)"; while [ "$(jam 0)" != "$J1" ]; do sleep 1; done; sleep 9; log "notifikasi: $(a shell dumpsys notification --noredact | grep -c 'NotificationRecord.*io.github.bimohadi.rona.*tag=')"; a shell dumpsys notification --noredact | grep -A30 'NotificationRecord.*io.github.bimohadi.rona' | grep -E "NotificationRecord|android.title|android.text|channel=|sound" | head -20 >> $O/urut.txt; simpanan; a shell input keyevent 26; sleep 2; foto 06_kunci; a shell wm dismiss-keyguard; sleep 9; foto 07_keluar
  a shell cmd statusbar expand-notifications; sleep 3; foto 08_notifikasi; ketuk "Sudah"; sleep 2; foto 09_sudah; simpanan; ketuk "10 menit lagi"; sleep 2; simpanan; a shell cmd statusbar collapse; sleep 4; foto 10_habis; log "layanan masih ada: $(a shell dumpsys activity services $P | grep -c 'ServiceRecord.*Layanan')"
  # 3. tombol di panel cepat
  a shell cmd statusbar add-tile $P/.Ubin; sleep 2; a shell cmd statusbar expand-settings; sleep 3; foto 11_panel; a shell cmd statusbar click-tile $P/.Ubin; sleep 1; a shell cmd statusbar collapse; sleep 9; foto 12_dari_panel; simpanan
  # 4. HP dinyalakan ulang: Rona kembali sendiri
  a logcat -d | grep -aE " Rona *:|AndroidRuntime|FATAL|ANR in io.github" | cut -c1-900 > $O/logcat_sebelum.txt; a shell svc wifi enable; a reboot; sleep 5; timeout 200 adb wait-for-device; for i in $(seq 1 80); do [ "$(timeout 5 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 2; done; sleep 8; a shell input keyevent 82; a shell wm dismiss-keyguard; sleep 25; foto 13_nyala_ulang; simpanan; a shell dumpsys alarm | grep -B1 -A8 "$P" | head -40 > $O/alarm.txt; a shell dumpsys jobscheduler | grep -A12 "$P/.Kerja" | head -30 > $O/kerja.txt; tutup; }

# server tiruan (Gemini dan GitHub) di komputer yang menjalankan emulator
server() { pkill -f gemini_tiruan.py; (python3 "$(dirname "$0")/gemini_tiruan.py" 8321 $O/gemini.txt $1 > $O/gemini_galat.txt 2>&1 &); sleep 1.5; }
atur() { curl -s -G "http://localhost:8321/atur" --data-urlencode "mode=$1" >/dev/null; }
pasang() { a shell am broadcast -n $P/.UjiTerima --es gemini "http://10.0.2.2:8321/v1beta/" ${1:+--es kunci $1} --ez mik true ${2:+--ez lgs true} >/dev/null; sleep 1; log "$(hasil | cut -c1-200)"; }
live() { curl -s -G "http://localhost:8321/atur" --data-urlencode "live=$1" >/dev/null; }
gagal() { curl -s "http://localhost:8321/atur?gagal=$1" >/dev/null; }
keadaan() { a shell am broadcast -n $P/.UjiTerima --ez keadaan true >/dev/null; sleep 1.2; log "$1: $(a logcat -d -s RonaUji | grep -o 'keadaan .*' | tail -1 | tr -d '\r' | cut -c9-900)"; }
tulisan() { a shell am broadcast -n $P/.UjiTerima --es tulis "$(printf '%s' "$1" | base64 -w0)" >/dev/null; }
balonnya() { tanya "brain.bubble&&brain.bubble.L?brain.bubble.L.join(' '):brain.bubble?brain.bubble.s:''"; }
balon() { log "$1: balon $(tanya "brain.bubble&&brain.bubble.L?brain.bubble.L.join(' '):brain.bubble?brain.bubble.s:''")"; }
dua() { local x; x=$(badan 0 0.9); a shell "(input tap $x &); sleep 0.12; input tap $x"; log "ketuk dua kali di $x"; }
# menekan tombol di dalam notifikasi Rona: panelnya dibuka, notifikasinya dilebarkan dulu kalau tombolnya belum kelihatan
notif() { local x i; a shell cmd statusbar expand-notifications; sleep 3; for i in 1 2 3; do x=$(titik "$1"); [ -n "$x" ] && break; python3 - > /tmp/xy.txt <<'PY'
import re
s=open('/tmp/u.xml',encoding='utf-8',errors='replace').read(); B=r'[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"'
t=[(int(m[2])+int(m[4]))//2 for m in re.finditer(r'text="(?:Rona ada di layarmu|Rona sedang sembunyi)"'+B,s)]; e=[((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2) for m in re.finditer(r'content-desc="(?:Expand|Luaskan)"'+B,s)]
if t and e: q=min(e,key=lambda k:abs(k[1]-t[0])); print(*q)
PY
[ -s /tmp/xy.txt ] && a shell input tap $(cat /tmp/xy.txt); sleep 1.5; done; [ -n "$2" ] && foto $2; log "notifikasi '$1' di $x"; [ -n "$x" ] && a shell input tap $x; sleep 2; a shell cmd statusbar collapse; sleep 2; }
# menekan tombol di menu Rona dengan jari sungguhan (letaknya ditanyakan ke aplikasinya)
tekan() { local x; a shell am broadcast -n $P/.UjiTerima --es letak "'$1'" >/dev/null; sleep 0.9; x=$(a logcat -d -s RonaUji | grep -o 'letak [0-9]* [0-9]* .*' | tail -1 | tr -d '\r'); log "tekan '$1': $x"; x=$(echo "$x" | awk '{print $2,$3}'); [ -n "$x" ] && a shell input tap $x; }
layanan_hantu() { a shell am broadcast -a rona.uji --ei suruh 95 >/dev/null; sleep ${1:-2}; }
isi_daftar() { a shell am broadcast -n $P/.UjiTerima --ez daftar true >/dev/null; sleep 1; log "$1: $(hasil | sed 's/.*daftar//' | cut -c1-600)"; }
segarkan() { a shell am broadcast -n $P/.UjiTerima --ez segar true >/dev/null; sleep ${1:-2.5}; }
# bertanya ke Gemini
skenario_tanya() {
  server
  siapkan; a shell am start -n $P/.Utama >/dev/null; sleep 5; tampilkan; pasang; cari "Tempel kuncinya"; foto 01_pasang_kunci
  ketuk "Tempel kuncinya"; sleep 2; a shell input text "kuncisalahkuncisalah1"; sleep 0.5; foto 01b_mengisi_kunci; a shell input keyevent 4; sleep 1; cari "Suara HP" 3; ketuk "Simpan"; sleep 3; foto 02_kunci_salah; ketuk "•"; a shell "input keyevent $(printf '67 %.0s' $(seq 1 32))"; a shell input text "abcdefghijklmnopqrstuvwx"; a shell input keyevent 4; sleep 1; cari "Suara HP" 3; ketuk "Simpan"; sleep 3.5; foto 03_kunci_cocok; pasang; [ -z "$(hasil | grep 'kunci 24')" ] && { log "KUNCI TIDAK TERSIMPAN LEWAT HALAMAN"; pasang abcdefghijklmnopqrstuvwx; }
  kabar "Seminar proposal skripsi" "$(a shell date +%F -d @$(( $(a shell date +%s | tr -d '\r') + 345600 )) | tr -d '\r')" "09.00" Tidak; a shell pm grant $P android.permission.RECORD_AUDIO; a shell input keyevent 3; diam 0.5 2; (T=60 a shell screenrecord --time-limit 32 --bit-rate 20000000 /sdcard/t.mp4 &) ; sleep 1; catat dengar pikir jawab; dua; tunggu dengar 20; sleep 0.6; foto 04_mendengarkan; tunggu pikir 25; foto 05_berpikir; tunggu jawab 25; sleep 0.7; foto 06_menjawab; sleep 3; foto 07_menjawab2; selesai_bicara; foto 08_selesai; a pull /sdcard/t.mp4 $O/tanya.mp4 >/dev/null 2>&1
  T() { atur $1; diam 0.5 1.5; catat dengar jawab; dua; tunggu jawab ${3:-45}; sleep 1; foto $2; log "$1: $(tanya "brain.bubble&&brain.bubble.L?brain.bubble.L.join(' '):''")"; }
  T panjang 09_panjang; sleep 5; foto 10_panjang2; X=$(badan 0 5.4); log "ketuk balon di $X"; a shell input tap $X; sleep 1.2; foto 11_ditutup
  diam 0.4 2; catat dengar jawab; a shell am broadcast -n $P/.UjiTerima --ez ketik true >/dev/null; sleep 5; foto 12_ketik; a shell input text "apa%situ%sELISA"; sleep 1.5; foto 13_ketik_isi; a shell input keyevent 66; tunggu jawab 30; sleep 1; foto 14_jawab_ketikan; selesai_bicara
  T flashhabis 15_flash_habis; selesai_bicara; T suarahabis 16_suara_habis; selesai_bicara; T pikirsalah 17_pikir; selesai_bicara; T semuahabis 18_semua_habis; selesai_bicara; pkill -f gemini_tiruan.py; T baik 19_tanpa_internet; selesai_bicara
  # mode miring, ditutup di tengah jalan, dan menu
  server; atur panjang; aplikasi ketik miring 7; diam 0.5 2; catat dengar jawab; dua; tunggu dengar 60; sleep 1; foto 20_miring_dengar; tunggu jawab 60; sleep 1; foto 21_miring_jawab; selesai_bicara; aplikasi ketik tegak 6; a shell input keyevent 3; sleep 1; diam 0.5 1; catat dengar; dua; tunggu dengar 30; sleep 1; a shell input tap $((W/2)) $((H/5)); sleep 1.5; log "ditutup dengan ketukan di luar: $(tanya brain.act.n), kartu $(a shell dumpsys activity activities | grep -c 'rona/.Tanya')"; a shell am broadcast -a rona.uji --ez menu true >/dev/null; sleep 2.5; foto 22_menu; a shell input tap 5 $((H/2)); cat $O/gemini.txt | cut -c1-260 >> $O/urut.txt; tutup; }

# pengingat lewat suara, dan menyimpannya ke GitHub (keduanya server tiruan)
bicara() { atur "$1"; diam ${2:-0.5} 1.2; catat dengar jawab ingat; dua; tunggu jawab 45; }
skenario_suara() {
  GH="http://10.0.2.2:8321/repos/Bimo-Hadi/Shimeji-Desktop"; server 4; siapkan; tampilkan; pasang abcdefghijklmnopqrstuvwx; a shell am broadcast -n $P/.UjiTerima --es github $GH --es izin "''" >/dev/null; sleep 1; log "$(hasil | cut -c1-200)"; segarkan; a shell input keyevent 3
  # 1. jamnya belum disebut: Rona bertanya balik, mikrofonnya menyala lagi sendiri, lalu dicatat dan papannya ditunjukkan
  atur ingatjam; diam 0.4 2; (T=90 a shell screenrecord --time-limit 60 --bit-rate 20000000 /sdcard/s.mp4 &); sleep 1; catat dengar jawab ingat; dua; tunggu dengar 20; foto 01_dengar; tunggu jawab 30; sleep 1; foto 02_bertanya_balik; tunggu dengar 40; foto 03_mendengar_lagi; tunggu jawab 30; sleep 1; foto 04_dicatat; isi_daftar "sesudah dicatat"; tunggu ingat 40; sleep 2.5; foto 05_papan; selesai_bicara; sleep 8; log "sesudah papannya: $(tanya brain.act.n), kartu $(tanya '!!brain.card')"; a pull /sdcard/s.mp4 $O/suara.mp4 >/dev/null 2>&1
  # 2. pribadi, dua mingguan, waktu yang sudah lewat, dan catatan yang tidak lengkap
  bicara pribadi 0.6; sleep 1; foto 06_pribadi; isi_daftar "sesudah pribadi"; selesai_bicara; sleep 7; bicara dua 0.4; sleep 1; isi_daftar "sesudah dua mingguan"; selesai_bicara; sleep 8
  for m in lewat bohong; do bicara $m 0.5; sleep 1; foto 07_$m; log "balon $m: $(tanya "brain.bubble&&brain.bubble.L?brain.bubble.L.join(' '):''")"; tunggu dengar 40 && log "$m: mikrofonnya menyala lagi"; sleep 0.5; a shell input keyevent 4; sleep 2; done; isi_daftar "sesudah yang salah"
  # 3. dihapus lewat suara
  bicara hapus 0.5; sleep 1; foto 08_hapus; isi_daftar "sesudah dihapus"; selesai_bicara
  # 4. menyambungkan GitHub dari halamannya: izin salah, izin kurang, lalu yang benar
  a shell am start -n $P/.Utama >/dev/null; sleep 4; cari "Sambungkan GitHub"; ketuk "Sambungkan GitHub"; sleep 1.5; cari "Tempel izinnya"; foto 09_sambungkan; for k in github_pat_salah0123456789 github_pat_kurang0123456789 github_pat_boleh0123456789; do x=$(titik "Tempel izinnya"); [ -z "$x" ] && x=$(titik "•"); a shell input tap $x; sleep 1.5; a shell input keyevent 123; a shell "input keyevent $(printf '67 %.0s' $(seq 1 32))"; a shell input text "$k"; sleep 0.5; a shell dumpsys input_method | grep -q "mInputShown=true" && a shell input keyevent 4; sleep 1.2; cari "Batal" 3; python3 - > /tmp/xy.txt <<'PY'
import re
s=open('/tmp/u.xml',encoding='utf-8',errors='replace').read(); t=[(int(m[2])+int(m[4]),int(m[1])+int(m[3])) for m in re.finditer(r'text="(?:Simpan)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',s)]; b=re.search(r'text="Batal"[^>]*bounds="\[(\d+),(\d+)\]',s); y=int(b[2])*2 if b else 1e9; t=[q for q in t if q[0]<y]
if t: print(max(t)[1]//2,max(t)[0]//2)
PY
  K0=$(grep -c "GITHUB POST /issues izin\|GITHUB GET.*izin boleh" $O/gemini.txt); for i in 1 2 3; do a shell input tap $(cat /tmp/xy.txt); log "simpan izin ${k:11:6} di $(cat /tmp/xy.txt)"; sleep 3; [ "$(grep -c "GITHUB POST /issues izin\|GITHUB GET.*izin boleh" $O/gemini.txt)" -gt "$K0" ] && break; log "ketukannya tidak sampai ke tombol: $(tanya "[Math.round(brain.x),Math.round(brain.y),brain.act.n].join()")"; done; foto 10_izin_${k:11:6}; done; a shell am broadcast -n $P/.UjiTerima --es github $GH >/dev/null; sleep 1; log "$(hasil | cut -c1-200)"; [ -z "$(hasil | grep 'izin true')" ] && { log "IZIN TIDAK TERSIMPAN LEWAT HALAMAN"; a shell am broadcast -n $P/.UjiTerima --es github $GH --es izin github_pat_boleh0123456789 >/dev/null; }
  a shell input keyevent 3; sleep 1; a shell am start -n $P/.Utama >/dev/null; sleep 2; gulir 20 90 200; gulir 20 90 200; sleep 1; cari "Kirim" 4; foto 11_daftar; ketuk "Kirim"; sleep 3; foto 12_terkirim; isi_daftar "sesudah satu dikirim"
  # 5. dengan izin: langsung ke GitHub, dan tidak hilang walaupun daftar GitHub telat beberapa detik
  a shell input keyevent 3; bicara "ingat:Kirim laporan QC"; sleep 1; segarkan; isi_daftar "baru dibuat, daftar GitHub masih telat"; sleep 9; segarkan; isi_daftar "sesudah GitHub menyusul"; selesai_bicara; sleep 8; bicara "hapus:Kirim laporan QC"; sleep 1; segarkan; isi_daftar "ditutup, daftar GitHub masih telat"; sleep 9; segarkan; isi_daftar "ditutup, GitHub menyusul"; selesai_bicara
  # 6. jawaban GitHub hilang di jalan: tidak boleh tercatat dua kali. Lalu izinnya dicabut
  curl -s "http://localhost:8321/atur?putus" >/dev/null; bicara "ingat:Rapat lab"; sleep 4; isi_daftar "jawaban GitHub hilang"; sleep 9; segarkan 4; isi_daftar "dikirim ulang"; a shell am broadcast -n $P/.UjiTerima --es github $GH --es izin github_pat_salah0123456789 >/dev/null; sleep 1; segarkan 4; a shell am broadcast -n $P/.UjiTerima --es github $GH >/dev/null; sleep 1; log "sesudah izinnya dicabut: $(hasil | cut -c1-200)"; isi_daftar "tanpa izin tetap terbaca"; a shell am start -n $P/.Utama >/dev/null; sleep 4; foto 13_halaman; cat $O/gemini.txt | cut -c1-300 >> $O/urut.txt; tutup; }

# ngobrol langsung (Gemini Live tiruan), lalu waktu sambungannya bermasalah, lalu tanpa internet sama sekali
skenario_langsung() {
  server 3; siapkan; tampilkan; pasang abcdefghijklmnopqrstuvwx ya; a shell pm grant $P android.permission.RECORD_AUDIO; a shell input keyevent 3; diam 0.5 2
  G() { live "$1"; a shell am broadcast -n $P/.UjiTerima --es live ws://10.0.2.2:8321/ws/x >/dev/null; diam 0.5 1.2; catat dengar pikir jawab ingat; dua; tunggu dengar 25; tunggu jawab ${2:-40}; sleep 1.2; }
  # 1. dua giliran dalam satu sambungan: Rona bertanya balik, mikrofonnya menyala lagi sendiri, lalu dicatat
  live ingatjam; (T=90 a shell screenrecord --time-limit 60 --bit-rate 20000000 /sdcard/l.mp4 &); sleep 1; catat dengar pikir jawab ingat; dua; tunggu dengar 20; foto 01_dengar; tunggu jawab 30; sleep 0.8; foto 02_bertanya_balik; balon "giliran 1"; tunggu dengar 40; foto 03_dengar_lagi; tunggu jawab 30; sleep 1; foto 04_dicatat; balon "giliran 2"; isi_daftar "sesudah dicatat"; tunggu ingat 40; sleep 2.5; foto 05_papan; selesai_bicara; sleep 8; keadaan "sesudah dua giliran"; a pull /sdcard/l.mp4 $O/langsung.mp4 >/dev/null 2>&1
  # 2. jawaban panjang yang mengalir, ditutup dengan ketukan
  G panjang; foto 06_panjang; balon "panjang"; sleep 5; foto 07_panjang2; balon "panjang, 5 detik kemudian"; X=$(badan 0 5.4); a shell input tap $X; sleep 1.5; foto 08_ditutup; log "sesudah diketuk: $(tanya brain.act.n)"
  # 3. tugas lain
  for m in "hapus:Seminar proposal skripsi" lewat cari nama musik tingkah:joget tingkah:terbang diamsaja; do G "$m"; foto 09_${m%%:*}; balon "$m"; a shell input keyevent 4; selesai_bicara; sleep 2; keadaan "sesudah $m"; a shell input keyevent 4; [ $m = tingkah:joget ] && { sleep 3; foto 10_joget; log "sesudah disuruh joget: $(tanya brain.act.n)"; }; [ $m = musik ] && { sleep 6; foto 10_musik; log "musik: $(tanya brain.act.n), irama $(tanya 'JSON.stringify(brain.irama())')"; }; done; a shell am broadcast -n $P/.UjiTerima --es musik berhenti >/dev/null
  # 4. diketik
  live baik; catat jawab; tulisan "apa itu ELISA"; tunggu jawab 30; sleep 1; foto 11_ketikan; balon "ketikan"; selesai_bicara; catat jawab; tulisan "jam berapa sekarang"; tunggu jawab 20; sleep 0.6; balon "jam"; selesai_bicara
  # 5. yang bermasalah: harus tetap dijawab lewat cara biasa, dan tidak dikerjakan dua kali
  atur pendek; for m in cara bisu putus putustengah jatah diam pelan "tugasputus:Rapat lab"; do G "$m" 60; balon "masalah $m"; foto 12_${m%%:*}; selesai_bicara; a shell input keyevent 4; sleep 1; keadaan "sesudah $m"; done; isi_daftar "Rapat lab harus satu"
  # 6. cara biasa: sambungan putus dua kali lalu berhasil, putus terus, suara lambat, suara macet
  pasang abcdefghijklmnopqrstuvwx; atur panjang; diam 0.5 1; gagal 2; catat jawab; dua; tunggu jawab 60; sleep 1; balon "putus dua kali"; selesai_bicara; gagal 9; catat jawab; dua; tunggu jawab 60; sleep 1; foto 13_putus_terus; balon "putus terus"; selesai_bicara; gagal 0; atur suaralambat; catat jawab; dua; tunggu jawab 60; sleep 12; foto 14_suara_lambat; log "suara lambat: $(a logcat -d -s Rona | tail -4 | cut -c30-200 | tr '\n' ' ')"; selesai_bicara; atur suaramacet; catat jawab; dua; tunggu jawab 60; sleep 14; foto 15_suara_macet; selesai_bicara
  atur cari; catat jawab; dua; tunggu jawab 60; sleep 1; balon "cari cara biasa"; selesai_bicara; atur nama; catat jawab; dua; tunggu jawab 60; sleep 1; balon "nama cara biasa"; foto 16_nama; selesai_bicara; atur "tingkah:transparan"; catat jawab; dua; tunggu jawab 60; selesai_bicara; sleep 4; foto 16b_transparan; keadaan "transparan lewat suara"; catat jawab; tulisan "padat"; sleep 4; keadaan "padat lewat tulisan"; atur "musik:tidur | 1"; diam 0.3 1; catat jawab; dua; tunggu jawab 60; selesai_bicara; sleep 5; foto 17_musik_tidur; keadaan "musik tidur satu menit"
  # 7. tanpa internet
  a shell am broadcast -n $P/.UjiTerima --es musik berhenti >/dev/null; a shell svc wifi disable; a shell svc data disable; sleep 4; log "jaringan: $(a shell dumpsys connectivity | grep -m1 -o 'Active default network: .*')"; for q in "ingatkan aku besok jam 7 pagi olahraga" "jadwalku apa aja" "setel musik fokus" "stop musik" "jelaskan ELISA"; do catat jawab; tulisan "$q"; tunggu jawab 20; sleep 0.8; balon "luring: $q"; selesai_bicara; sleep 2; done; foto 18_tanpa_internet; isi_daftar "luring"; keadaan "luring"; catat dengar jawab; dua; sleep 6; foto 19_dengar_tanpa_internet
  # 8. halaman obrolan
  a shell svc wifi enable; a shell svc data enable; a shell input keyevent 3; a shell am broadcast -a rona.uji --ei suruh 50 >/dev/null; sleep 3; a shell am start -n $P/.Utama >/dev/null; sleep 4; cari "Buka obrolan" 14; foto 20_kartu_tanya; ketuk "Buka obrolan"; sleep 3; foto 21_obrolan; ketuk "Cari di semua"; sleep 1.5; a shell input text "flow"; sleep 2.5; foto 22_cari; a shell input keyevent 4; sleep 1.5; ketuk "Hapus"; sleep 1; foto 23_yakin; ketuk "Yakin?"; sleep 2; keadaan "satu dihapus"; ketuk "Hapus semua"; sleep 2; foto 24_hapus_semua; ketuk "Hapus semua"; sleep 2; foto 25_kosong; keadaan "dihapus semua"; cat $O/gemini.txt | cut -c1-420 >> $O/urut.txt; tutup; }

# yang diingat Rona tentang Bimo: lewat Gemini, lewat obrolan langsung, tanpa internet, dan di halamannya
skenario_ingatan() {
  server 3; siapkan; tampilkan; pasang abcdefghijklmnopqrstuvwx; a shell pm grant $P android.permission.RECORD_AUDIO; a shell input keyevent 3; diam 0.5 2; isi_ingatan() { a shell am broadcast -n $P/.UjiTerima --ez ingatan true >/dev/null; sleep 1.2; log "$1: $(a logcat -d -s RonaUji | grep -o 'ingatan .*' | tail -1 | cut -c1-600)"; }
  # 1. cara biasa: dicatat, dipakai lagi, diganti, rahasia ditolak, dilupakan, nomor yang tidak ada
  U() { atur "$1"; diam 0.5 1; catat jawab; dua; tunggu jawab 45; sleep 1; balon "$2"; [ -n "$3" ] && foto $3; selesai_bicara; a shell input keyevent 4; sleep 1.5; isi_ingatan "sesudah $1"; }
  U "simpan:Skripsi Bimo tentang hipoksia pada sel punca" "dicatat" 01_dicatat; U "simpan:Bimo suka matcha tanpa gula" "dicatat lagi"; U "simpan:Bimo suka matcha, tanpa gula." "yang sama"; U tanyaingat "ditanya" 02_ditanya; U "ganti:Skripsi Bimo tentang exosome" "diganti"; U "simpan:Password wifi Bimo kucing123" "rahasia" 03_rahasia; U "simpan:Nomor kartu Bimo 4111 1111 1111 1111" "nomor kartu"; U "lupa:matcha" "dilupakan"; U "lupa:tidak ada" "tidak ada"
  # 2. obrolan langsung
  pasang abcdefghijklmnopqrstuvwx ya; L() { live "$1"; a shell am broadcast -n $P/.UjiTerima --es live ws://10.0.2.2:8321/ws/x >/dev/null; diam 0.5 1.2; catat jawab; dua; tunggu jawab 45; sleep 1.5; balon "langsung $2"; [ -n "$3" ] && foto $3; a shell input keyevent 4; selesai_bicara; sleep 2; isi_ingatan "sesudah langsung $1"; a shell input keyevent 4; }
  L "simpan:Bimo magang di ProSTEM" "dicatat" 04_langsung; L tanyaingat "ditanya" 05_langsung_ditanya; L "simpan:PIN ATM Bimo 123456" "rahasia"; L "lupa:prostem" "dilupakan"
  # 3. tanpa internet, diketik
  a shell svc wifi disable; a shell svc data disable; sleep 4; for q in "inget ya, aku alergi kacang, udang, sama kepiting" "ingat skripsiku dibimbing Pak Rizal" "kamu inget apa aja soal aku?" "lupain soal kacang" "inget ya password laptopku kucing" "ingat besok jam 7 ada rapat" "kamu inget apa aja soal aku?"; do catat jawab; tulisan "$q"; tunggu jawab 20; sleep 0.8; balon "luring: $q"; selesai_bicara; sleep 1.5; isi_ingatan "luring"; done; foto 06_luring; isi_daftar "pengingat dari kata ingat"
  cat $O/gemini.txt | cut -c1-420 >> $O/urut.txt; tutup; }

# halaman ingatan dan halaman obrolan: tambah, ubah, hapus. Rona disembunyikan dulu supaya ketukannya tidak kena dia
skenario_halaman() {
  isi_ingatan() { a shell am broadcast -n $P/.UjiTerima --ez ingatan true >/dev/null; sleep 1.2; log "$1: $(a logcat -d -s RonaUji | grep -o 'ingatan .*' | tail -1 | cut -c1-600)"; }
  akhirnya() { a shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; a shell cat /sdcard/u.xml > /tmp/u.xml; python3 -c "
import re,sys; s=open('/tmp/u.xml',encoding='utf-8').read(); q=[m for m in re.finditer(r'text=\"([^\"]*)\"[^>]*bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"',s) if m[1].lower()==sys.argv[1]]; m=q[-1]; print((int(m[2])+int(m[4]))//2,(int(m[3])+int(m[5]))//2)" "$1"; } # tombol terakhir dengan tulisan itu, misalnya di kotak pertanyaan
  duaKali() { local x=$(titik "$1"); log "dua kali '$1' di $x"; [ -n "$x" ] && { a shell input tap $x; sleep 0.8; a shell input tap $x; }; }
  server 3; siapkan; tampilkan; pasang abcdefghijklmnopqrstuvwx ya; a shell pm grant $P android.permission.RECORD_AUDIO; a shell input keyevent 3; diam 0.5 2
  L() { live "$1"; a shell am broadcast -n $P/.UjiTerima --es live ws://10.0.2.2:8321/ws/x >/dev/null; diam 0.5 1.2; catat jawab; dua; tunggu jawab 45; sleep 1.5; balon "langsung $1"; a shell input keyevent 4; selesai_bicara; sleep 2; isi_ingatan "sesudah langsung $1"; a shell input keyevent 4; }
  L "simpan:Skripsi Bimo tentang exosome"; L "simpan:Bimo magang di ProSTEM"; L "lupa:prostem"; for q in "inget ya, aku suka matcha" "inget ya, dospemku Pak Rizal"; do catat jawab; tulisan "$q"; tunggu jawab 30; selesai_bicara; sleep 1; done; a shell svc wifi disable; a shell svc data disable; sleep 3; for q in "inget ya, aku suka matcha" "inget ya, dospemku Pak Rizal"; do catat jawab; tulisan "$q"; tunggu jawab 20; selesai_bicara; sleep 1; done; a shell svc wifi enable; a shell svc data enable; isi_ingatan "sebelum halaman"
  a shell am broadcast -a rona.uji --ei suruh 50 >/dev/null; sleep 4; a shell am start -n $P/.Utama >/dev/null; sleep 4; cari "Buka ingatan" 16; foto 01_kartu; ketuk "Buka ingatan"; sleep 3; foto 02_halaman; ketuk "Misalnya: aku"; sleep 1.5; a shell input text "Aku%slebih%ssuka%sjawaban%ssingkat"; sleep 2; foto 03_ketik; a shell input keyevent 4; sleep 1.5; ketuk "Tambah ingatan"; sleep 2.5; foto 04_ditambah; isi_ingatan "ditambah di halaman"; ketuk "Misalnya: aku"; sleep 1; a shell input text "password%skucing"; sleep 1; a shell input keyevent 4; sleep 1; ketuk "Tambah ingatan"; sleep 2; foto 05_ditolak; isi_ingatan "rahasia di halaman"; a shell input keyevent 4; sleep 1.5; ketuk "Buka ingatan"; sleep 3
  ketuk "Ubah"; sleep 2.5; foto 06_ubah; a shell input text "%ssekali"; sleep 1; a shell input keyevent 4; sleep 1.5; ketuk "Simpan"; sleep 2; foto 07_diubah; isi_ingatan "diubah"; duaKali "Hapus"; sleep 2; foto 08_dihapus; isi_ingatan "dihapus satu"; a shell settings put system user_rotation 1; sleep 5; foto 09_miring; a shell settings put system user_rotation 0; sleep 4; a shell input keyevent 4; sleep 2; ketuk "Ingat hal tentang kamu"; sleep 1.5; foto 10_dimatikan; isi_ingatan "dimatikan"
  a shell am force-stop $P; sleep 2; a shell am start -n $P/.Utama >/dev/null; sleep 6; a shell am broadcast -a rona.uji --ei suruh 50 >/dev/null; sleep 4; a shell am start -n $P/.Utama >/dev/null; sleep 3; isi_ingatan "sesudah aplikasinya dimatikan"; cari "Buka ingatan" 16; ketuk "Buka ingatan"; sleep 3; foto 11_mati; ketuk "Nyalakan"; sleep 2; isi_ingatan "dinyalakan"; cari "Hapus semua" 5; ketuk "Hapus semua"; sleep 2; foto 12_hapus_semua; x=$(akhirnya "hapus semua"); log "ya di $x"; a shell input tap $x; sleep 2; foto 13_kosong; isi_ingatan "dihapus semua"
  a shell input keyevent 4; sleep 2; keadaan "sebelum hapus obrolan"; ketuk "Buka obrolan"; sleep 3; foto 14_obrolan; duaKali "Hapus"; sleep 2; keadaan "satu obrolan dihapus"; foto 15_satu_dihapus; ketuk "Hapus semua"; sleep 2; x=$(akhirnya "hapus semua"); log "ya di $x"; a shell input tap $x; sleep 2; foto 16_obrolan_kosong; keadaan "semua obrolan dihapus"; cat $O/gemini.txt | cut -c1-420 >> $O/urut.txt; tutup; }

# batas gerakan: seberapa sering digambar dan seberapa banyak kerja prosesornya di tiap pilihan, lalu baterai yang menipis
skenario_baterai() {
  server 3; siapkan; tampilkan; pasang abcdefghijklmnopqrstuvwx; a shell input keyevent 3; a shell dumpsys battery unplug; a shell dumpsys battery set temp 300; a shell dumpsys battery set level 60; sleep 2
  B() { tanya "[brain.bt?brain.bt.tk:0,brain.rehat?'istirahat':'aktif',brain.act.n,brain.dog.act.n,brain.da.n,'eco'+penjaga.eco].join()"; }
  kerja() { a shell cat /proc/$(a shell pidof $P | tr -d '\r')/stat | awk '{print $14+$15}'; }
  ukur() { local c0 c1 t0 t1; bersihlog; c0=$(kerja); t0=$(date +%s%N); sleep $2; c1=$(kerja); t1=$(date +%s%N); log "$1: prosesor $(python3 -c "print('%.1f'%(($c1-$c0)/(($t1-$t0)/1e9)))")% satu inti, $(a logcat -d -s RonaUji | grep -o '[0-9.]* fps |' | awk '{s+=$1;n++} END{printf "%.1f gambar per detik (%d catatan)", s/(n?n:1), n}'), $(a logcat -d -s RonaUji | grep -o 'GERAK .*' | tr -d '\r' | cut -c7- | tail -8 | tr '\n' ' ')"; }
  # 1. tiap pilihan: sebentar sesudah dipilih, waktu istirahat, dan waktu tertidur
  for n in 30 32 31; do a shell am broadcast -a rona.uji --ei suruh $n >/dev/null; sleep 1.5; foto 0${n}_dipilih; log "pilihan $n: $(B)"; ukur "pilihan $n, 75 detik pertama" 75; log "sesudahnya: $(B)"
    [ $n = 30 ] && continue; js "brain.queue=[];brain.mode='floor';brain.setAct('diam',{react:1});brain.act.dur=.3;brain.bt.sisa=0;brain.bt.rehat=0"; sleep 5; log "disuruh istirahat: $(B)"; ukur "pilihan $n, istirahat" 30; foto 1${n}_istirahat; log "sesudahnya: $(B)"
    js "brain.bt.dari=brain.t-999;brain.act.dur=0;brain.bt.rehat=400"; sleep 7; log "disuruh tidur: $(B)"; ukur "pilihan $n, tertidur" 30; foto 2${n}_tidur
    # 2. disentuh waktu tertidur: langsung bangun
    bersihlog; X=$(badan 0 0.9); T0=$(date +%s%N); a shell input tap $X; for i in $(seq 1 30); do [ "$(a logcat -d -s RonaUji | grep -c 'GERAK ')" -gt 0 ] && break; sleep 0.1; done; log "disentuh waktu tidur: bereaksi $(( ($(date +%s%N)-T0)/1000000 )) ms (termasuk adb), $(B)"; foto 3${n}_disentuh; sleep 6; log "6 detik kemudian: $(B)"; done
  # 3. baterai menipis, hampir habis, lalu dicas
  a shell am broadcast -a rona.uji --ei suruh 32 >/dev/null; sleep 6; a shell dumpsys battery set level 19; for i in $(seq 1 36); do case "$(B)" in 2,*) break ;; esac; sleep 1.5; done; foto 40_baterai19; log "baterai 19%: $(B), balon $(balonnya)"
  a shell dumpsys battery set level 9; for i in $(seq 1 36); do case "$(B)" in 3,*) break ;; esac; sleep 1.5; done; foto 41_baterai9; log "baterai 9%: $(B), balon $(balonnya)"; sleep 22; foto 42_tidur; log "22 detik kemudian: $(B)"; X=$(badan 0 0.9); a shell input tap $X; sleep 2; log "disentuh: $(B)"; sleep 25; log "25 detik kemudian: $(B)"
  a shell dumpsys battery set ac 1; sleep 3.5; foto 43_dicas; log "dicas: $(B), balon $(balonnya)"; a shell dumpsys battery set level 60; a shell dumpsys battery set temp 440; sleep 62; log "HP panas 44 derajat: $(B)"; a shell dumpsys battery set temp 300; sleep 62; log "sudah dingin: $(B)"
  a shell dumpsys battery unplug; a shell settings put global low_power 1; sleep 4; log "mode hemat HP: $(B)"; a shell settings put global low_power 0; sleep 4; log "mode hemat HP dimatikan: $(B)"
  # 4. diminta lewat tulisan, dan halamannya
  for q in "jangan kebanyakan gerak ya" "bebas gerak" "mode sedang"; do tulisan "$q"; sleep 5; log "ditulis '$q': $(B), balon $(balonnya)"; selesai_bicara; done
  a shell am broadcast -a rona.uji --ei suruh 50 >/dev/null; sleep 4; a shell am start -n $P/.Utama >/dev/null; sleep 4; cari "Gerakan dan baterai" 14; foto 50_kartu; ketuk "Hemat"; sleep 1.5; foto 51_hemat; ketuk "Bebas"; sleep 1.5; foto 52_bebas; a shell am force-stop $P; sleep 2; a shell am start -n $P/.Utama >/dev/null; sleep 5; ketuk "Tampilkan Rona"; sleep 9; a shell input keyevent 3; sleep 3; log "sesudah aplikasinya dimatikan (harus 0): $(B)"
  a shell dumpsys battery reset; tutup; }

# musik, nama, dan pengingat yang diucapkan
skenario_musik() {
  server 3; siapkan; tampilkan; pasang abcdefghijklmnopqrstuvwx; a shell input keyevent 3; a shell am broadcast -n $P/.UjiTerima --ez ukurmusik true >/dev/null; sleep 22; a logcat -d -s RonaUji | grep -o "ukur .*" | tee -a $O/urut.txt
  for m in joget fokus santai tidur; do a shell am broadcast -n $P/.UjiTerima --es musik $m >/dev/null; sleep 5; (T=30 a shell screenrecord --time-limit 9 --bit-rate 16000000 /sdcard/m_$m.mp4 &); sleep 10; foto 01_$m; log "$m: $(tanya brain.act.n) irama $(tanya 'JSON.stringify(brain.irama())')"; keadaan $m; a pull /sdcard/m_$m.mp4 $O/m_$m.mp4 >/dev/null 2>&1; done
  a shell input keyevent 26; sleep 20; keadaan "layar mati"; a shell dumpsys power | grep -i "rona:" | head -3 | tee -a $O/urut.txt; a shell input keyevent 26; sleep 1; a shell wm dismiss-keyguard; sleep 5; a shell cmd statusbar expand-notifications; sleep 3; foto 02_notifikasi; a shell cmd statusbar collapse; sleep 1; a shell cmd media_session dispatch pause; sleep 2; keadaan "dijeda dari kontrol media"; a shell cmd media_session dispatch play; sleep 2; keadaan "dilanjutkan"; a shell cmd media_session dispatch stop; sleep 2; keadaan "dihentikan dari kontrol media"
  diam 0.5 2; X=$(badan 0 0.9); a shell input swipe $X $X 900; sleep 2.5; foto 03_menu; log "menu $(jendela | grep menu)"; tekan "Musik santai"; sleep 4; foto 04_dari_menu; keadaan "dari menu"; diam 0.5 1; a shell am broadcast -a rona.uji --ez menu true >/dev/null; sleep 2.5; foto 05_menu_menyala; tekan "Musik santai"; sleep 3; keadaan "ditekan lagi"; a shell am broadcast -a rona.uji --ei suruh 12 >/dev/null; sleep 6; foto 06_joget_viral; keadaan "joget viral"; sleep 26; keadaan "joget viral selesai"
  # nama
  a shell am start -n $P/.Utama >/dev/null; sleep 4; foto 07_halaman; cari "Simpan nama" 16; foto 08_nama; ketuk "Simpan nama"; python3 - > /tmp/xy.txt <<'PY'
import re
s=open('/tmp/u.xml',encoding='utf-8',errors='replace').read()
for m in re.finditer(r'text="(Rona|Salju|Pip|Bimo)"[^>]*class="android.widget.EditText"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',s): print((int(m[2])+int(m[4]))//2,(int(m[3])+int(m[5]))//2,m[1])
PY
  while read x y n; do [ $n = Rona ] && { a shell input tap $x $y </dev/null; sleep 1.2; a shell input keyevent 123 </dev/null; a shell "input keyevent $(printf '67 %.0s' $(seq 1 18))" </dev/null; a shell input text Mimi </dev/null; sleep 0.6; a shell input keyevent 4 </dev/null; sleep 1; }; done < /tmp/xy.txt; cari "Simpan nama" 4; ketuk "Simpan nama"; sleep 3; foto 09_nama_baru; keadaan "nama diganti"; for i in 1 2 3 4 5 6; do gulir 20 90 200; done; sleep 1; foto 10_atas_nama_baru; js "brain.say('halo',4)"; tutup; }

# pengingat yang diucapkan: direkam lebih dulu, dibunyikan waktu Rona kelihatan dan waktu layarnya mati
skenario_ucap() {
  server 3; siapkan; tampilkan; pasang abcdefghijklmnopqrstuvwx; a shell input keyevent 3; hari() { a shell date +%F -d @$(( $(a shell date +%s | tr -d '\r') + ${1:-0} )) | tr -d '\r'; }; jam() { a shell date +%H.%M -d @$(( $(a shell date +%s | tr -d '\r') + $1 )) | tr -d '\r'; }; detik() { a shell date +%S | tr -d '\r' | sed 's/^0//'; }; a shell cmd audio set-volume 5 5 2>/dev/null; a shell media volume --stream 5 --set 5 >/dev/null 2>&1; log "volume notifikasi $(a shell dumpsys audio | grep -A6 'STREAM_NOTIFICATION' | grep -m1 -o 'streamVolume:[0-9]*')"
  while [ $(detik) -gt 15 ]; do sleep 2; done; J1=$(jam 120); kabar "Seminar proposal skripsi" "$(hari 120)" "$J1" Tidak "Bimbingan Pak Rizal" "$(hari 86400)" "09.30" Tidak; sleep 8; keadaan "rekaman disiapkan"; grep REKAMAN $O/gemini.txt | tee -a $O/urut.txt; diam 0.3 1; while [ "$(jam 0)" != "$J1" ]; do sleep 1; done; (T=60 a shell screenrecord --time-limit 25 --bit-rate 20000000 /sdcard/u.mp4 &); for i in $(seq 1 40); do [ "$(tanya "brain.act.n==='ingat'&&!!brain.bubble&&!!brain.bubble.L")" = true ] && break; sleep 0.4; done; foto 01_rona_bicara; balon "Rona"; for i in $(seq 1 30); do [ "$(tanya '!!brain.dog.bubble')" = true ] && break; sleep 0.3; done; foto 02_husky_bicara; log "husky: $(tanya "brain.dog.bubble?brain.dog.bubble.s:''") rahang $(tanya 'brain.jawV')"; sleep 9; foto 03_sesudah; keadaan "sesudah diucapkan"; a pull /sdcard/u.mp4 $O/ucap.mp4 >/dev/null 2>&1; js "brain.ingatOk()"; sleep 3
  # layar mati: suaranya menyusul notifikasi
  while [ $(detik) -gt 15 ]; do sleep 2; done; J1=$(jam 120); kabar "Ganti medium sel" "$(hari 120)" "$J1" "Tiap hari"; sleep 8; keadaan "rekaman kedua"; a shell input keyevent 26; while [ "$(jam 0)" != "$J1" ]; do sleep 1; done; sleep 4; log "layar $(a shell dumpsys power | grep -o 'mWakefulness=[A-Za-z]*' | head -1), pemain suara: $(a shell dumpsys audio | grep -c 'usage=USAGE_NOTIFICATION_EVENT content=CONTENT_TYPE_SPEECH')"; keadaan "layar mati"; a shell dumpsys power | grep -i "rona:" | head -2 | tee -a $O/urut.txt; sleep 8; keadaan "layar mati, selesai"
  # Rona disembunyikan dan layanannya mati: aplikasinya harus bertahan sampai selesai bicara
  a shell input keyevent 26; a shell wm dismiss-keyguard; sleep 6; js "brain.ingatOk()"; sleep 2; a shell am start -n $P/.Utama >/dev/null; sleep 3; for i in 1 2 3; do gulir 20 90 200; done; ketuk "Sembunyikan Rona"; sleep 3; a shell input keyevent 3; while [ $(detik) -gt 15 ]; do sleep 2; done; J1=$(jam 120); kabar "Kirim laporan QC" "$(hari 120)" "$J1" Tidak; sleep 8; keadaan "tersembunyi, direkam"; a shell input keyevent 26; while [ "$(jam 0)" != "$J1" ]; do sleep 1; done; sleep 4.5; keadaan "tersembunyi, layar mati"; sleep 8; a shell input keyevent 26; a shell wm dismiss-keyguard; sleep 8; foto 04_keluar; js "brain.ingatOk()"; sleep 6
  # dibisukan: tidak ada suara
  a shell cmd audio set-ringer-mode SILENT 2>/dev/null; a shell am broadcast -n $P/.UjiTerima --ez keadaan true >/dev/null; a shell am start -n $P/.Utama >/dev/null; sleep 4; cari "Dengarkan contohnya" 10; foto 05_halaman; ketuk "Dengarkan contohnya"; sleep 4; foto 06_contoh; keadaan "contoh"; cat $O/gemini.txt | cut -c1-300 >> $O/urut.txt; tutup; }

# lama berjalan: gerakan dan sentuhan acak, dicatat pemakaian memorinya tiap menit
skenario_tahan() {
  siapkan; tampilkan; a shell input keyevent 3; ingatan() { a shell dumpsys meminfo $P | tr -d '\r' | awk '/Native Heap/&&!n{n=$3} /Dalvik Heap/&&!d{d=$3} /EGL mtrack/{e=$3} /GL mtrack/&&!/EGL/{g=$3} /TOTAL PSS|TOTAL  /&&!t{for(i=1;i<=NF;i++)if($i~/^[0-9]+$/){t=$i;break}} END{print "native",n,"dalvik",d,"egl",e,"gl",g,"total",t}'; }
  M=${MENIT:-10}; for m in $(seq 1 $M); do for k in $(seq 1 9); do n=$(shuf -n1 -e 1 2 3 4 5 6 10 11 12 13 14 15 16 17 17 18 7); a shell am broadcast -a rona.uji --ei suruh $n >/dev/null; sleep 2; X=$(badan 0 0.9); [ $((k%3)) = 0 ] && [ -n "$X" ] && a shell input swipe $X $((RANDOM%W)) $((H*20/100 + RANDOM%(H/2))) $((150+RANDOM%600)); [ $((k%4)) = 0 ] && { a shell settings put system user_rotation $((RANDOM%2)); }; sleep 3; done; log "menit $m: $(ingatan) | $(a logcat -d -s RonaUji | grep 'fps |' | tail -1 | cut -c34-) | utas $(a shell "ls /proc/\$(pidof $P)/task | wc -l" | tr -d '\r') berkas $(a shell "run-as $P ls /proc/\$(pidof $P)/fd | wc -l" | tr -d '\r')"; done; a shell settings put system user_rotation 0; sleep 4; foto 01_akhir; tutup; }

# APK yang benar-benar dibagikan (bertanda tangan, tanpa alat uji), dipakai seperti orang memakainya
skenario_polos() {
  a shell wm size ${W}x${H}; a shell wm density $D; a shell settings put system accelerometer_rotation 0; a shell settings put system user_rotation 0; a shell settings put secure show_ime_with_hard_keyboard 1; a shell settings put system screen_off_timeout 1800000; a shell settings put global hide_error_dialogs 1; a shell svc power stayon true; sleep 3; a logcat -G 16M 2>/dev/null; bersihlog; log "Android $(a shell getprop ro.build.version.release | tr -d '\r') API $(a shell getprop ro.build.version.sdk | tr -d '\r')"
  a install -r "$(dirname "$0")/Rona.apk" 2>&1 | tail -1 | tee -a $O/urut.txt; kotakR() { a shell dumpsys window windows | tr -d '\r' | python3 -c "
import re,sys
t=sys.stdin.read(); o=[]
for b in re.split(r'\n(?=  Window #)',t):
    m=re.match(r'\s*Window #\d+ Window\{\S+ \S+ Rona (\d|menu)\}',b)
    if not m or not re.search(r'mHasSurface=true',b) or 'mViewVisibility=0x0' not in b: continue
    f=re.search(r'(?:mFrame=|\bframe=|containing.*?mFrame=)\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]',b)
    if f and (int(f[3])-int(f[1]))>8: o.append((m[1],)+tuple(int(v) for v in f.groups()))
for q in o: print(*q)"; }
  a shell am start -n $P/.Utama >/dev/null; sleep 6; foto 01_buka; ketuk "Buka pengaturan izin"; sleep 4; foto 02_izin_sistem; a shell appops set $P SYSTEM_ALERT_WINDOW allow; a shell am start -n $P/.Utama >/dev/null; sleep 5; foto 03_kembali; x=$(titik "Tampilkan Rona"); [ -n "$x" ] && ketuk "Tampilkan Rona"; sleep 4; foto 04_tampil; for t in Allow ALLOW Izinkan; do x=$(titik "$t"); [ -n "$x" ] && { a shell input tap $x; log "notifikasi diizinkan"; break; }; done; sleep 5; foto 05_halaman; gulir 75 25; sleep 1.5; foto 06_gulir; gulir 75 25; sleep 1.5; foto 07_gulir
  a shell input keyevent 3; sleep 8; foto 08_layar_depan; log "jendela: $(kotakR | tr '\n' ';')"; for i in 1 2 3 4 5 6; do K=$(kotakR | sort -k1 | awk '$1!="menu"{w=$4-$2;h=$5-$3;if(w*h>m){m=w*h;b=$0}}END{print b}'); set -- $K; [ -n "$2" ] || { sleep 2; continue; }; X="$(( ($2+$4)/2 )) $(( $3+($5-$3)*6/10 ))"; a shell input swipe $X $X 1000; sleep 2.2; kotakR | grep -q menu && break; done; foto 09_menu; log "menu: $(kotakR | grep menu)"; a shell input tap 6 $((H/3)); sleep 1.5
  for i in 1 2 3 4; do K=$(kotakR | awk '$1!="menu"{w=$4-$2;h=$5-$3;if(w*h>m){m=w*h;b=$0}}END{print b}'); set -- $K; X="$(( ($2+$4)/2 )) $(( $3+($5-$3)*6/10 ))"; a shell "(input tap $X &); sleep 0.12; input tap $X"; sleep 1.6; [ $i = 1 ] && foto 10_ketuk_dua; done
  K=$(kotakR | awk '$1!="menu"{w=$4-$2;h=$5-$3;if(w*h>m){m=w*h;b=$0}}END{print b}'); set -- $K; a shell input swipe $(( ($2+$4)/2 )) $(( $3+($5-$3)*6/10 )) $((W*7/10)) $((H*3/10)) 260; sleep 0.5; foto 11_dilempar; sleep 6; foto 12_sesudah
  a shell am start -n $P/.Utama >/dev/null; sleep 3; gulir 20 90 200; gulir 20 90 200; cari "Tambah pengingat" 4; ketuk "Tambah pengingat"; sleep 1.5; cari "Misalnya" 3; foto 13_isian; ketuk "Misalnya"; sleep 1.5; a shell input text "Seminar%sproposal"; sleep 1; foto 14_ketik; a shell input keyevent 4; sleep 1; cari "Simpan di HP ini saja" 4; ketuk "Simpan di HP ini saja"; sleep 3; gulir 25 75; sleep 1.5; foto 15_tersimpan
  a shell input keyevent 3; a shell settings put system user_rotation 1; sleep 14; foto 16_miring; a shell settings put system user_rotation 0; sleep 12; foto 17_tegak; a shell cmd statusbar expand-notifications; sleep 3; foto 18_notifikasi; a shell cmd statusbar collapse; sleep 25; foto 19_akhir; log "layanan: $(a shell dumpsys activity services $P | grep -c 'ServiceRecord.*Layanan')"; tutup; }
# memasang versi baru di atas versi yang sedang dipakai Bimo: pengingat, ukuran, dan pilihannya harus tetap ada
skenario_naik() {
  a shell wm size ${W}x${H}; a shell wm density $D; a shell settings put system accelerometer_rotation 0; a shell settings put system user_rotation 0; a shell settings put secure show_ime_with_hard_keyboard 1; a shell settings put system screen_off_timeout 1800000; a shell settings put global hide_error_dialogs 1; a shell svc power stayon true; sleep 3; a logcat -G 16M 2>/dev/null; bersihlog
  versi() { a shell dumpsys package $P | grep -m1 -o "versionName=[0-9.]*"; }; layan() { a shell dumpsys activity services $P | grep -c 'ServiceRecord.*Layanan'; }
  a install -r -g "$(dirname "$0")/lama.apk" 2>&1 | tail -1; log "terpasang: $(versi)"; a shell appops set $P SYSTEM_ALERT_WINDOW allow; a shell am start -n $P/.Utama >/dev/null; sleep 6; ketuk "Tampilkan Rona"; sleep 10; foto 01_lama; a shell am start -n $P/.Utama >/dev/null; sleep 3; cari "Tambah pengingat" 4; ketuk "Tambah pengingat"; sleep 1.5; cari "Misalnya" 3; ketuk "Misalnya"; sleep 1.5; a shell input text "Seminar%sproposal"; sleep 1; a shell input keyevent 4; sleep 1; cari "Simpan di HP ini saja" 4; ketuk "Simpan di HP ini saja"; sleep 3; foto 02_lama_pengingat; cari "Hemat baterai" 14; ketuk "Hemat baterai"; sleep 2; foto 03_lama_hemat; a shell input keyevent 3; sleep 4
  a install -r "$(dirname "$0")/Rona.apk" 2>&1 | tail -1 | tee -a $O/urut.txt; log "sekarang: $(versi)"; sleep 12; log "layanan sesudah dipasang: $(layan)"; foto 04_sesudah_dipasang; a shell am start -n $P/.Utama >/dev/null; sleep 6; foto 05_halaman; x=$(titik "Tampilkan Rona"); [ -n "$x" ] && { log "ditampilkan lagi"; ketuk "Tampilkan Rona"; sleep 9; }; log "pengingatnya masih ada: $(titik "Seminar proposal")"; foto 06_pengingat; cari "Gerakan dan baterai" 16; foto 07_batas; a shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; a shell cat /sdcard/u.xml > /tmp/u.xml; log "pilihan: $(python3 -c "
import re; s=open('/tmp/u.xml',encoding='utf-8',errors='replace').read(); print([m for m in ('Jarang bergerak','Bergerak sebentar','Bergerak terus') if m in s])")"; a shell input keyevent 3; sleep 6; foto 08_akhir; log "layanan: $(layan)"; tutup; }
# bening: sentuhan di badan Rona harus sampai ke aplikasi lain, juga waktu dia bergerak dan jendelanya berganti
skenario_tembus() {
  siapkan; tampilkan; aplikasi polos tegak 6; sampai() { a logcat -d -s RonaUji | grep -c SAMPAI; }; tolak() { a logcat -d | grep -c "Dropping untrusted touch"; }
  sopan() { a shell am broadcast -n $P/.UjiTerima --ez sopan $1 >/dev/null; sleep ${2:-1.5}; }; jen() { a shell dumpsys window windows | tr -d '\r' | python3 -c "
import re,sys
o=[]
for b in re.split(r'\n(?=  Window #)',sys.stdin.read()):
    m=re.match(r'\s*Window #\d+ Window\{\S+ \S+ Rona (\d)\}',b)
    if m and 'mHasSurface=true' in b: o.append(m[1]+' alpha='+(re.search(r'alpha=([0-9.]+)',b) or ['','1'])[1]+(' tembus' if 'NOT_TOUCHABLE' in b.split('mAttrs')[1][:900] else ''))
print('; '.join(o))"; }
  # ketuk n kali di badannya, sambil menyuruhnya bergerak kalau diminta
  coba() { local n=$2 s=$(sampai) t=$(tolak) i X; for i in $(seq 1 $n); do [ -n "$3" ] && [ $((i%3)) = 1 ] && a shell am broadcast -a rona.uji --ei suruh $(shuf -n1 -e 1 2 3 4 5 6 10 11 12 13 14 15 16 17 18) >/dev/null; X=$(badan 0 0.9); [ -n "$X" ] && a shell input tap $X; sleep 0.3; done; sleep 0.6; log "$1: sampai ke aplikasi lain $(( $(sampai)-s )) dari $n, ditahan Android $(( $(tolak)-t )) | $(jen)"; }
  diam 0.5 2; coba "padat (harusnya 0)" 3; diam 0.5 2; sopan true; foto 01_bening; a shell dumpsys input > $O/input_bening.txt; coba "bening, diam" 5; foto 02_bening; coba "bening, bergerak" 24 ya; a shell dumpsys input > $O/input_gerak.txt; foto 03_bening_gerak; sopan false 2.5; diam 0.5 2; coba "padat lagi (harusnya 0)" 3
  # cara sungguhan: tiga ketukan cepat di aplikasi lain, lalu mengetuk di tempat Rona berdiri
  diam 0.5 2; s=$(sampai); X=$(badan 0 0.9); a shell "input tap $((W/2)) $((H*30/100)); sleep 0.2; input tap $((W/3)) $((H*32/100)); sleep 0.2; input tap $((W/2)) $((H*34/100)); sleep 0.7; input tap $X"; sleep 0.6; log "tiga ketukan cepat lalu di badannya: sampai $(( $(sampai)-s )) dari 4 | $(jen)"; sleep 4; log "sesudah tenang: $(jen)"
  # keluar dari halaman Rona sewaktu papan ketiknya terbuka: dia harus padat lagi
  a shell am start -n $P/.Utama >/dev/null; sleep 4; cari "Tambah pengingat" 4; ketuk "Tambah pengingat"; sleep 1.5; cari "Misalnya" 3; ketuk "Misalnya"; sleep 3; foto 04_mengetik_di_halaman; log "mengetik di halamannya: $(jen)"; a shell input keyevent 3; sleep 5; foto 05_pulang; log "pulang sambil mengetik: $(jen)"; aplikasi polos tegak 5; diam 0.5 2; coba "padat sesudah pulang (harusnya 0)" 3
  # pergantian jendela direkam di latar polos, nanti dilihat apakah Rona pernah berkedip
  diam 0.2 1; (T=60 a shell screenrecord --time-limit 40 --bit-rate 24000000 /sdcard/g.mp4 &); sleep 1.5; for n in 17 5 18 12 3 17 14 6; do a shell am broadcast -a rona.uji --ei suruh $n >/dev/null; sleep 4.5; done; sleep 4; a pull /sdcard/g.mp4 $O/gerak.mp4 >/dev/null 2>&1; log "$(a logcat -d -s RonaUji | grep 'fps |' | tail -1 | cut -c34-300)"; tutup; }
# mode transparan yang dipilih sendiri: selalu bening, semua sentuhan tembus, sampai dikembalikan
skenario_bening() {
  siapkan; tampilkan; aplikasi polos tegak 6; sampai() { a logcat -d -s RonaUji | grep -c SAMPAI; }; tolak() { a logcat -d | grep -c "Dropping untrusted touch"; }
  jen() { a shell dumpsys window windows | tr -d '\r' | python3 -c "
import re,sys
o=[]
for b in re.split(r'\n(?=  Window #)',sys.stdin.read()):
    m=re.match(r'\s*Window #\d+ Window\{\S+ \S+ Rona (\d|menu)\}',b)
    if m and 'mHasSurface=true' in b: o.append(m[1]+' alpha='+(re.search(r'alpha=([0-9.]+)',b) or ['','1'])[1]+(' tembus' if 'NOT_TOUCHABLE' in b.split('mAttrs')[1][:900] else ''))
print('; '.join(o))"; }
  coba() { local n=$2 s=$(sampai) t=$(tolak) i X; for i in $(seq 1 $n); do [ -n "$3" ] && [ $((i%3)) = 1 ] && a shell am broadcast -a rona.uji --ei suruh $(shuf -n1 -e 1 2 3 4 5 6 10 11 12 13 14 15 16 17 18) >/dev/null; X=$(badan 0 0.9); [ -n "$X" ] && a shell input tap $X; sleep 0.3; done; sleep 0.6; log "$1: sampai ke aplikasi lain $(( $(sampai)-s )) dari $n, ditahan Android $(( $(tolak)-t )) | $(jen)"; }
  # 1. dinyalakan dari notifikasi
  diam 0.5 2; coba "padat (harusnya 0)" 3; notif "Transparan" 01_notifikasi; diam 0.5 2; foto 03_transparan; coba "transparan, diam" 6; coba "transparan, bergerak" 24 ya; foto 04_bergerak
  diam 0.5 2; K0=$(tanya '[Math.round(brain.x),Math.round(brain.y)].join()'); X=$(badan 0 0.9); a shell input swipe $X $((W*2/10)) $((H*30/100)) 500; sleep 1.5; log "ditarik: dari $K0 ke $(tanya '[Math.round(brain.x),Math.round(brain.y)].join()') (harusnya tetap)"; X=$(badan 0 0.9); a shell input swipe $X $X 1200; sleep 1.5; log "ditekan lama: menu $(jendela | grep -c menu) (harusnya 0)"
  # 2. menunya masih bisa dipakai dari notifikasi, lalu Rona tetap transparan sesudahnya
  notif "Menu"; foto 05_menu; log "menu: $(jen)"; T0=$(tanya 'Math.round(brain.scale*100)'); tekan "Perbesar"; sleep 1; tekan "Perbesar"; sleep 1.5; log "ukuran $T0% -> $(tanya 'Math.round(brain.scale*100)')%"; tekan "Gerakan acak"; sleep 3; log "sesudah menu: $(jen)"; coba "sesudah menu" 5
  # 3. pengingat waktu transparan: notifikasinya bunyi, papannya kelihatan bening dan tidak menghalangi
  hari() { a shell date +%F -d @$(( $(a shell date +%s | tr -d '\r') + ${1:-0} )) | tr -d '\r'; }; jam() { a shell date +%H.%M -d @$(( $(a shell date +%s | tr -d '\r') + $1 )) | tr -d '\r'; }; detik() { a shell date +%S | tr -d '\r' | sed 's/^0//'; }; while [ $(detik) -gt 25 ]; do sleep 2; done; J1=$(jam 60); kabar "Seminar proposal skripsi" "$(hari 60)" "$J1" Tidak; while [ "$(jam 0)" != "$J1" ]; do sleep 1; done; sleep 8; foto 06_pengingat; log "papan: $(tanya '[brain.act.n,brain.sign?1:0].join()'), notifikasi pengingat $(a shell dumpsys notification --noredact | tr -d '\r' | grep -A40 "pkg=$P" | grep -c 'Seminar proposal')"; coba "waktu papan pengingat" 5; sleep 12; foto 07_sesudah_pengingat
  # 4. halaman: paling kelihatan (55%) dan paling samar (15%)
  a shell am start -n $P/.Utama >/dev/null; sleep 4; cari "Seberapa kelihatan" 16; foto 08_halaman; read SX SY <<< "$(titik 'Seberapa kelihatan')"; geserke() { a shell input swipe $((W/2)) $((SY + 40*D/160)) $((W*$1/100)) $((SY + 40*D/160)) 500; sleep 1.5; }; geserke 97; foto 09_paling_jelas; aplikasi polos tegak 5; diam 0.5 2; coba "paling jelas, bergerak" 24 ya; foto 10_jelas; a shell am start -n $P/.Utama >/dev/null; sleep 4; cari "Seberapa kelihatan" 16; read SX SY <<< "$(titik 'Seberapa kelihatan')"; geserke 3; aplikasi polos tegak 5; diam 0.5 2; foto 11_samar; coba "paling samar" 5
  # 5. layar diputar, layar mati lalu hidup: masih transparan
  aplikasi polos miring 9; foto 12_miring; log "miring: $(jen)"; aplikasi polos tegak 9; a shell input keyevent 26; sleep 4; a shell input keyevent 26; sleep 1; a shell wm dismiss-keyguard; sleep 5; diam 0.5 2; coba "sesudah layar mati" 5
  # 6. tanya lewat kartu waktu transparan
  server 3; pasang abcdefghijklmnopqrstuvwx; a shell pm grant $P android.permission.RECORD_AUDIO; atur pendek; catat jawab; a shell am broadcast -n $P/.UjiTerima --es tulis "$(printf 'apa itu ELISA' | base64 -w0)" >/dev/null; tunggu jawab 30; sleep 1.5; foto 13_menjawab; coba "waktu menjawab" 4; selesai_bicara
  # 7. dikembalikan dari notifikasi
  notif "Bisa disentuh" 14_notifikasi; diam 0.5 2; foto 15_padat; coba "padat lagi (harusnya 0)" 3; diam 0.5 2; X=$(badan 0 0.9); a shell input swipe $X $X 900; sleep 2; foto 16_menu_lagi; log "ditekan lama: menu $(jendela | grep -c menu) (harusnya 1)"; a shell input tap 6 $((H/3)); sleep 1
  # 8. asisten HP: tahan tombol home langsung bicara dengan Rona
  a shell input keyevent 3; sleep 1; a shell cmd role add-role-holder android.app.role.ASSISTANT $P 0 2>&1 | tr -d '\r' | tee -a $O/urut.txt; sleep 3; log "asisten: $(a shell settings get secure assistant | tr -d '\r') peran: $(a shell cmd role get-role-holders android.app.role.ASSISTANT 2>/dev/null | tr -d '\r')"; atur pendek; catat dengar jawab; a shell input keyevent 219; tunggu dengar 20; foto 17_asisten; tunggu jawab 40; sleep 1; foto 18_asisten_jawab; balon "asisten"; selesai_bicara; a shell input keyevent 4; sleep 1
  a shell am broadcast -a rona.uji --ei suruh 50 >/dev/null; sleep 4; catat dengar jawab; a shell input keyevent 219; tunggu dengar 20; foto 19_asisten_waktu_sembunyi; tunggu jawab 40; sleep 1; foto 20_jawab; a shell am start -n $P/.Utama >/dev/null; sleep 4; cari "asisten HP ini" 14; foto 21_halaman_asisten; tutup; }
skenario_$SK
