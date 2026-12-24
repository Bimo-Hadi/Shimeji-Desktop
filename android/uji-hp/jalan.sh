#!/bin/bash
# dijalankan di emulator: $1 = folder hasil, $2 = lebar, $3 = tinggi, $4 = dpi
O=$1; W=${2:-1080}; H=${3:-2400}; D=${4:-420}; P=io.github.bimohadi.rona; mkdir -p $O; a() { timeout ${T:-60} adb "$@"; }; foto() { a exec-out screencap -p > $O/$1.png; }; log() { echo "[$(date +%T)] $*" | tee -a $O/urut.txt; }
js() { a shell "am broadcast -a rona.uji --es js \"$1\"" >/dev/null; }
tekan() { a shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; a shell cat /sdcard/u.xml > /tmp/u.xml; python3 - "$1" <<'PY'
import re,sys
s=open('/tmp/u.xml',encoding='utf-8',errors='replace').read(); m=re.search(r'text="[^"]*'+re.escape(sys.argv[1])+r'[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',s)
print('' if not m else '%d %d'%((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2))
PY
}
kotak() { a shell dumpsys window windows | tr -d '\r' | awk '/Window #|  Window\{/{n=$0} /mFrame=|frame=/{if(n~/Rona [0-9]/){print n" "$0; n=""}}' | head -12; }
a shell wm size ${W}x${H}; a shell wm density $D; a shell settings put global window_animation_scale 1; a shell settings put system accelerometer_rotation 0; a shell settings put system user_rotation 0; a shell settings put secure show_ime_with_hard_keyboard 1; sleep 3
a logcat -c; a install -r -g android/keluar/rona-uji.apk 2>&1 | tail -1 | tee -a $O/urut.txt; a shell am start -n $P/.Utama >/dev/null; sleep 6; foto 01_halaman_izin
a shell appops set $P SYSTEM_ALERT_WINDOW allow; a shell input keyevent 3; sleep 1; a shell am start -n $P/.Utama >/dev/null; sleep 3; foto 02_halaman; x=$(tekan "Tampilkan Rona"); log "tombol di $x"; a shell input tap $x; sleep 12; foto 03_tampil; kotak > $O/kotak1.txt
a shell input swipe $((W/2)) $((H*7/10)) $((W/2)) $((H*2/10)) 400; sleep 2; foto 04_gulir1; a shell input swipe $((W/2)) $((H*7/10)) $((W/2)) $((H*2/10)) 400; sleep 2; foto 05_gulir2; a shell input swipe $((W/2)) $((H*7/10)) $((W/2)) $((H*1/10)) 400; sleep 2; foto 06_gulir3
a shell input keyevent 3; sleep 3; foto 07_layar_depan; js "brain.setAct('lambai',{react:1})"; sleep 2; foto 08_lambai; js "brain.say('halo',4)"; sleep 1.5; foto 09_balon
log "rekam jalan"; (T=40 a shell screenrecord --time-limit 24 --bit-rate 16000000 /sdcard/a.mp4 &) ; sleep 1; js "brain.setAct('jalan',{to:brain.h.bounds().l+60,react:1})"; sleep 6; js "brain.setAct('jalan2',{react:1})"; sleep 6; js "brain.order('jelajah')"; sleep 14; a pull /sdcard/a.mp4 $O/jalan.mp4 >/dev/null 2>&1
js "brain.mode='floor';brain.setGround();brain.queue=[];brain.setAct('diam',{react:1});brain.act.dur=30;brain.x=brain.px=(brain.h.bounds().l+brain.h.bounds().r)/2"; sleep 3; js "'POS '+[brain.x,brain.y,brain.u].join()"; sleep 1; R=$(a logcat -d -s RonaUji | grep -o "POS [0-9.,-]*" | tail -1 | cut -d' ' -f2); log "letak $R"; X=$(python3 -c "x,y,u=map(float,'$R'.split(','));k=$D/160;print(int(x*k),int((y-u*0.9)*k))" 2>/dev/null); log "badan $X"
set -- $X; (T=30 a shell screenrecord --time-limit 14 --bit-rate 16000000 /sdcard/b.mp4 &); sleep 1; a shell input swipe $1 $2 $((W*3/10)) $((H*35/100)) 700; sleep 0.3; foto 10_dilempar; sleep 4; js "brain.mode='floor';brain.setGround();brain.queue=[];brain.setAct('diam',{react:1});brain.act.dur=30;brain.x=brain.px=(brain.h.bounds().l+brain.h.bounds().r)/2"; sleep 2; a shell input tap $1 $2; sleep 5; a pull /sdcard/b.mp4 $O/tarik.mp4 >/dev/null 2>&1
js "brain.mode='floor';brain.setGround();brain.queue=[];brain.setAct('diam',{react:1});brain.act.dur=30;brain.x=brain.px=(brain.h.bounds().l+brain.h.bounds().r)/2"; sleep 2.5; a shell input swipe $1 $2 $1 $2 900; sleep 1.5; foto 11_menu; a shell input keyevent 3; a shell input tap 20 $((H/2)); sleep 1
js "brain.ingatkan([{k:'',e:{judul:'Seminar proposal skripsi',jam:true,ulang:''},w:N.wall(),kind:'kini'}],false)"; sleep 5; foto 12_papan
a shell settings put system user_rotation 1; sleep 7; foto 13_miring; js "brain.setAct('lambai',{react:1})"; sleep 2; foto 14_miring2; a shell am start -n $P/.Utama >/dev/null; sleep 4; foto 15_halaman_miring; a shell settings put system user_rotation 0; sleep 6; foto 16_tegak_lagi
a shell input keyevent 3; a shell input keyevent 26; sleep 5; a shell input keyevent 26; sleep 1; a shell wm dismiss-keyguard; sleep 5; foto 17_bangun; kotak > $O/kotak2.txt
a shell dumpsys meminfo $P > $O/memori.txt; a shell dumpsys activity services $P > $O/layanan.txt; a shell dumpsys alarm | grep -A6 $P | head -30 > $O/alarm.txt; a shell dumpsys jobscheduler | grep -A4 "$P/.Kerja" | head -20 > $O/kerja.txt; a shell dumpsys window windows > $O/window.txt; a logcat -d > $O/logcat_semua.txt; grep -E "Rona|AndroidRuntime|DEBUG  |libEGL|F libc|Untrusted" $O/logcat_semua.txt > $O/logcat.txt; tail -n 30000 $O/logcat_semua.txt | gzip > $O/logcat_semua.gz; rm $O/logcat_semua.txt; log selesai
