// Menyatukan halaman: jendela, tombol, dan menu klik kanan.
(function () {
  'use strict';
  const $ = (i) => document.getElementById(i), desk = $('desk'), menu = $('menu'), grip = $('grip'), M = R.M;
  const T = R.tr, ENUI = { cara: 'How to play', kontrol: 'Controls', h1: 'Hi, I am Rona', p1: 'I wander around this screen by myself. Feel free to bother me.', a1: 'Wiggle the cursor near me', b1: 'My hair and coat flutter. Sometimes I chase it, sometimes I shoo it.', a2: 'Pet my head', b2: 'Move the cursor back and forth without clicking.', a3: 'Drag, then throw', b3: 'You can pull my goggles too.', a4: 'Play with my puppet', b4: 'Click, pet, lift her up high, or pull until I get dragged along.', a7: 'Throw a ball for the husky', b7: 'Press Throw a ball, then drag and throw it. He does the chasing.', a5: 'Scroll over me', b5: 'I shrink to the size of a letter, or grow as tall as the screen.', a6: 'Right-click', b6: 'Every menu is there.', g1: 'Move', g2: 'of 1,000,000,000', mimik: 'Face', ukuran: 'Size', r0: 'Reminders', r1: 'What', r2: 'Date', r3: 'Time', r4: 'Repeat', r5: 'Save to GitHub', r6: 'Preview the sign', r7: 'Coming up' };
  const fail = (t) => { const g = $('gagal'); g.textContent = t; g.style.display = 'block'; };
  const simpan = (o) => { try { localStorage.setItem('rona', JSON.stringify(o)); } catch (e) { } }, ingat = () => { try { return JSON.parse(localStorage.getItem('rona')) || {}; } catch (e) { return {}; } };
  const mode = { over: false, w: innerWidth, h: innerHeight };
  const kaki = () => (b ? b.u : 66) * 0.27; // telapak depan husky dan boneka digambar sedikit di bawah garis lantai, jadi sisakan tempat supaya tidak terpotong
  const bounds = () => ({ l: 0, t: 0, r: innerWidth, floor: innerHeight - Math.max(mode.over ? 2 : 56, kaki()) });
  const wins = [...document.querySelectorAll('.win')];
  const platforms = () => { if (mode.over) return []; const out = []; for (const w of wins) { const r = w.getBoundingClientRect(); if (r.width && r.top > 40) out.push({ id: w.id, x0: r.left, x1: r.right, y: r.top }); } return out; };
  // ruang kosong di antara panel kiri dan kanan
  const ruang = () => { let l = 0, r = innerWidth; if (mode.over) return { l, r }; for (const w of wins) { const q = w.getBoundingClientRect(); if (!q.width || q.width > innerWidth * 0.7) continue; if (q.left + q.width / 2 < innerWidth / 2) l = Math.max(l, q.right); else r = Math.min(r, q.left); } return { l, r }; };
  let st, b; const pref = ingat(); if (pref.l === 'en') R.LANG = 'en';
  try { st = new R.Stage({ root: $('lapis'), bounds, ruang, platforms, height: innerWidth < 560 ? (R.WebIngat ? (innerHeight < 680 ? 120 : 165) : 200) : innerHeight < 640 ? 230 : 270 }); b = st.b; } catch (e) { fail(T('Rona butuh WebGL2, dan peramban ini belum mendukungnya. Coba buka di Chrome, Edge, atau Firefox versi baru.', 'Rona needs WebGL2, which this browser does not support yet. Try a recent Chrome, Edge, or Firefox.')); console.error(e); return; }
  if (pref.s) { const q = b.limits(); b.scale = M.clamp(pref.s, q[0], q[1]); b.scaleT.snap(b.scale); } st.quiet = !!pref.q; b.noDoll = !!pref.d; if (pref.h) b.dog.on = false; st.mute = !!pref.m; if (matchMedia('(prefers-reduced-motion:reduce)').matches) b.mood.tenaga = 0.15;
  window.rona = b;

  // ---- perintah yang dipakai tombol, menu, dan ikon baki
  const wake = () => { b.pinSleep = false; }, free = () => b.grounded() && !b.drag;
  const go = (n) => () => { wake(); b.order(n); };
  const CMD = {
    gerak: [['Gerakan acak', 'Random move'], go('gerak')], set: [['Satu set joget', 'Dance set'], go('set')], viral: [['Joget viral', 'Viral dance'], go('viral')], jelajah: [['Jelajah layar', 'Explore'], go('jelajah')], campur: [['Percobaan lab', 'Lab experiment'], go('campur')], camilan: [['Kasih camilan', 'Give a snack'], () => { b.feed(); }], jam: [['Lihat jam', 'Check time'], go('jam')],
    main: [['Main sama boneka', 'Play with puppet'], () => { wake(); b.noDoll = false; b.order(R.HELP.pick(R.DUET)); }], mainH: [['Main sama husky', 'Play with husky'], () => { wake(); if (!b.dog.on) b.dogToggle(true); b.order(R.HELP.pick(R.HDUET)); }], bola: [['Lempar bola', 'Throw a ball'], () => { wake(); if (!b.dog.on) b.dogToggle(true); b.dogPlay(); }], tulang: [['Kasih tulang', 'Give a bone'], () => { b.dogBone(); }],
    kaca: [['Kacamata lab', 'Goggles'], () => { b.toggleMask(); }, () => b.mask > 0.5], boneka: [['Boneka mini', 'Puppet'], () => { b.noDoll = !b.noDoll; }, () => !b.noDoll], husky: [['Husky', 'Husky'], () => { b.dogToggle(); }, () => b.dog.on], tidur: [['Tidurkan', 'Sleep'], () => { b.pinSleep = !b.pinSleep; if (b.pinSleep) { b.queue = []; if (free()) b.setAct('tidur'); } else if (b.act.n === 'tidur') { b.say('kaget'); b.setAct('regang', { react: 1 }); } }, () => b.pinSleep], ucap: [['Balon ucapan', 'Speech bubbles'], () => { st.quiet = !st.quiet; if (st.quiet) b.bubble = null; }, () => !st.quiet],
    panggil: [['Panggil ke tengah', 'Call to the middle'], () => { const q = bounds(); b.call((q.l + q.r) / 2); }], ingat: [['Pengingat terdekat', 'Next reminder'], () => { b.berikutnya(); }], bunyi: [['Bunyi pengingat', 'Reminder sound'], () => { st.mute = !st.mute; if (!st.mute) st.bunyi(0); }, () => !st.mute],
  };
  const GROUPS = [[['Rona', 'Rona'], ['gerak', 'viral', 'jelajah', 'campur', 'camilan', 'jam']], [['Boneka dan husky', 'Puppet and husky'], ['main', 'mainH', 'bola', 'tulang']], [['Tampilan', 'Show'], ['kaca', 'boneka', 'husky', 'ucap', 'tidur', ...(R.WebIngat ? ['bunyi'] : [])]]];
  const save = () => simpan({ s: b.scale, q: st.quiet, d: b.noDoll, h: !b.dog.on, m: !!st.mute, l: R.LANG }), L = (k) => T(CMD[k][0][0], CMD[k][0][1]);
  const run = (k) => { b.touch = b.t; CMD[k][1](); refresh(); save(); };
  const refresh = () => { for (const e of document.querySelectorAll('[data-c]')) { const c = CMD[e.dataset.c]; if (c[2]) e.setAttribute('aria-pressed', c[2]()); } };
  for (const [t, ks] of GROUPS) { const h = document.createElement('h2'), d = document.createElement('div'); h.dataset.id = t[0]; h.dataset.en = t[1]; h.className = 'grup'; d.className = 'tombol'; d.setAttribute('role', 'group'); for (const k of ks) { const e = document.createElement('button'); e.type = 'button'; e.dataset.c = k; e.id = 'b-' + k; e.onclick = () => run(k); d.appendChild(e); } $('btn').append(h, d); }
  const clock = () => { $('jam').textContent = new Date().toLocaleTimeString(T('id-ID', 'en-GB'), { hour: '2-digit', minute: '2-digit' }); };
  // ganti bahasa: tulisan di halaman, menu, nama mimik, dan ucapan
  const texts = [...document.querySelectorAll('[data-t]')].map((e) => [e, e.textContent, ENUI[e.dataset.t]]); let note = null, lastE = ''; const lang = (l) => { R.LANG = l; document.documentElement.lang = l; for (const x of texts) x[0].textContent = T(x[1], x[2]); for (const e of document.querySelectorAll('[data-c]')) e.textContent = L(e.dataset.c); for (const e of document.querySelectorAll('.grup')) { e.textContent = T(e.dataset.id, e.dataset.en); e.nextSibling.setAttribute('aria-label', e.textContent); } for (const e of document.querySelectorAll('[data-l]')) e.setAttribute('aria-pressed', e.dataset.l === l); $('w1').setAttribute('aria-label', T('Cara main', 'How to play')); $('w2').setAttribute('aria-label', T('Kontrol', 'Controls')); $('grip').title = T('Tarik untuk mengubah ukuran', 'Drag to resize'); if (note) say(note[0], note[1]); if ($('pasang').dataset.id) $('pasang').textContent = T($('pasang').dataset.id, $('pasang').dataset.en); lastE = b.exprName; $('wajah').textContent = R.exprText(lastE); if (R.WebIngat) R.WebIngat.lang(); clock(); };
  for (const e of document.querySelectorAll('[data-l]')) e.onclick = () => { if (R.LANG === e.dataset.l) return; lang(e.dataset.l); lastNo = -1; save(); b.say('halo', 3); }; const say = (id, en) => { note = id ? [id, en] : null; $('info').textContent = id ? T(id, en) : ''; }; refresh();
  const toV = (s) => { const q = b.limits(); return Math.round(1000 * Math.log(s / q[0]) / Math.log(q[1] / q[0])); }, fromV = (v) => { const q = b.limits(); return q[0] * Math.pow(q[1] / q[0], v / 1000); };
  $('size').value = toV(b.scale); $('size').oninput = (e) => { b.resize(fromV(+e.target.value)); save(); };

  if (R.WebIngat) R.WebIngat.start(st, b); let lastNo = -1; if (R.LANG === 'en') lang('en'); else lang('id');

  // ---- menu klik kanan
  const size = (k) => { b.resize(b.scale * k); save(); };
  const openMenu = (x, y) => {
    menu.textContent = ''; const add = (t, f) => { const e = document.createElement('button'); e.type = 'button'; e.setAttribute('role', 'menuitem'); e.textContent = t; e.onclick = () => { closeMenu(); f(); }; menu.appendChild(e); }, hr = () => menu.appendChild(document.createElement('hr'));
    for (const k of ['gerak', 'viral', 'jelajah', 'campur', 'jam']) add(L(k), () => run(k)); hr(); for (const k of ['main', 'mainH', 'bola', 'camilan', 'tulang']) add(L(k), () => run(k)); hr(); if (R.WebIngat) { add(L('ingat'), () => run('ingat')); hr(); } add(b.mask > 0.5 ? T('Naikkan kacamata', 'Goggles up') : T('Pakai kacamata', 'Wear goggles'), () => run('kaca')); add(b.noDoll ? T('Keluarkan boneka', 'Bring out the puppet') : T('Simpan boneka', 'Put the puppet away'), () => run('boneka')); add(b.dog.on ? T('Simpan husky', 'Put the husky away') : T('Keluarkan husky', 'Bring out the husky'), () => run('husky')); add(b.pinSleep ? T('Bangunkan', 'Wake up') : T('Tidurkan', 'Sleep'), () => run('tidur')); add(st.quiet ? T('Nyalakan balon ucapan', 'Turn on speech bubbles') : T('Matikan balon ucapan', 'Turn off speech bubbles'), () => run('ucap')); hr();
    const u = document.createElement('div'); u.className = 'uk'; const s = document.createElement('span'), o = document.createElement('output'), m = document.createElement('button'), p = document.createElement('button'); s.textContent = T('Ukuran', 'Size'); m.type = p.type = 'button'; m.textContent = '−'; p.textContent = '+'; m.setAttribute('aria-label', T('Perkecil', 'Smaller')); p.setAttribute('aria-label', T('Perbesar', 'Bigger')); const show = () => { o.textContent = Math.round(b.scale * b.baseH) + ' px'; }; m.onclick = () => { size(1 / 1.25); show(); }; p.onclick = () => { size(1.25); show(); }; show(); u.append(s, m, o, p); menu.appendChild(u); hr(); add(T('English', 'Bahasa Indonesia'), () => { document.querySelector('[data-l=' + T('en', 'id') + ']').click(); });
    if (mode.over) { hr(); add(T('Kembali ke jendela', 'Back to window'), () => mode.exit()); add(T('Sembunyikan', 'Hide'), () => mode.hide()); }
    menu.classList.add('on'); const w = menu.offsetWidth, h = menu.offsetHeight; menu.style.left = M.clamp(x, 6, innerWidth - w - 6) + 'px'; menu.style.top = M.clamp(y, 6, innerHeight - h - 6) + 'px'; mode.menu = true; menu.querySelector('button').focus({ preventScroll: true });
  };
  const closeMenu = () => { menu.classList.remove('on'); mode.menu = false; };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

  // ---- kursor, sentuh, tarik, scroll, cubit
  const pts = new Map(); let grab = null, hold = 0, pinch = 0; const inUI = (t) => t.closest && t.closest('#menu,#grip,input,select');
  desk.addEventListener('pointerdown', (e) => {
    pts.set(e.pointerId, [e.clientX, e.clientY]); if (inUI(e.target)) return; if (mode.menu) closeMenu();
    if (e.pointerType === 'mouse' && e.button !== 0) return; if (st.down(e.clientX, e.clientY)) { e.preventDefault(); e.stopPropagation(); grab = e.pointerId; try { desk.setPointerCapture(e.pointerId); } catch (x) { } if (e.pointerType !== 'mouse') hold = setTimeout(() => { if (b.press && !b.press.moved) { b.press = null; grab = null; openMenu(e.clientX, e.clientY); } }, 560); }
    if (pts.size === 2) { const a = [...pts.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) / b.scale; clearTimeout(hold); }
  }, true);
  const letGo = (x, y) => { grab = null; clearTimeout(hold); try { st.up(x, y); } finally { b.letAll(); } refresh(); };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && e.buttons === 0 && (grab !== null || b.press || b.drag || b.maskHeld || b.pull || (b.dog.ball && b.dog.ball.user))) letGo(e.clientX, e.clientY); if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2 && pinch) { const a = [...pts.values()]; b.resize(Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) / pinch); save(); return; } st.move(e.clientX, e.clientY); if (b.press && b.press.moved) clearTimeout(hold); if (e.pointerType === 'mouse') hover(e.clientX, e.clientY); });
  const lift = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; clearTimeout(hold); if (grab === e.pointerId) letGo(e.clientX, e.clientY); }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift); desk.addEventListener('lostpointercapture', lift); addEventListener('blur', () => { pts.clear(); if (grab !== null) letGo(b.cur.x, b.cur.y); });
  desk.addEventListener('contextmenu', (e) => { if (st.hit(e.clientX, e.clientY)) { e.preventDefault(); openMenu(e.clientX, e.clientY); } else if (mode.over) e.preventDefault(); });
  desk.addEventListener('wheel', (e) => { if (st.hit(e.clientX, e.clientY)) { e.preventDefault(); st.wheel(e.deltaMode ? e.deltaY * 30 : e.deltaY); save(); } }, { passive: false });
  let gripT = 0, gs = null; const hover = (x, y) => { const h = b.press || b.drag ? null : st.hit(x, y); desk.style.cursor = b.drag || b.maskHeld || b.pull || (b.dog.ball && b.dog.ball.user) || b.dog.mode === 'drag' ? 'grabbing' : h === 'papan' ? 'pointer' : h ? 'grab' : ''; if (h) gripT = performance.now() + 1300; };
  grip.addEventListener('pointerdown', (e) => { e.preventDefault(); grip.setPointerCapture(e.pointerId); gs = { s: b.scale, d: Math.max(Math.hypot(e.clientX - b.x, e.clientY - (b.y - b.u * 2)), 20) }; });
  grip.addEventListener('pointermove', (e) => { gripT = performance.now() + 1300; if (gs) { b.resize(gs.s * Math.hypot(e.clientX - b.x, e.clientY - (b.y - b.u * 2)) / gs.d); save(); } }); grip.addEventListener('pointerup', () => { gs = null; }); grip.addEventListener('pointercancel', () => { gs = null; });

  // ---- jendela bisa digeser; Rona ikut kalau sedang berdiri di atasnya
  for (const w of wins) { const h = w.querySelector('header'); let d = null; h.addEventListener('pointerdown', (e) => { const r = w.getBoundingClientRect(); d = [e.clientX - r.left, e.clientY - r.top]; h.setPointerCapture(e.pointerId); w.style.right = 'auto'; w.style.left = r.left + 'px'; w.style.top = r.top + 'px'; }); h.addEventListener('pointermove', (e) => { if (!d) return; w.style.left = M.clamp(e.clientX - d[0], -200, innerWidth - 90) + 'px'; w.style.top = M.clamp(e.clientY - d[1], 0, innerHeight - 110) + 'px'; }); const up = () => { d = null; }; h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up); }
  addEventListener('resize', () => { const q = bounds(); b.x = M.clamp(b.x, q.l + 60, q.r - 60); });

  // ---- putaran utama
  let stop = false, skip = 0, lastS = 0; const loop = (t) => { requestAnimationFrame(loop); if (stop || (b.act.n === 'tidur' && (skip ^= 1))) return; if (!st.safe(t)) { stop = true; fail(T('Rona tidak bisa digambar di peramban ini. Muat ulang halaman untuk mencoba lagi.', 'Rona cannot be drawn in this browser. Reload the page to try again.')); return; }
    if (b.moveNo !== lastNo) { lastNo = b.moveNo; $('no').textContent = (lastNo + 1).toLocaleString(T('id-ID', 'en-US')); } const s = Math.round(b.scale * b.baseH); if (s !== lastS) { lastS = s; $('sz').textContent = s + ' px'; if (document.activeElement !== $('size')) $('size').value = toV(b.scale); } if (b.exprName !== lastE) { lastE = b.exprName; $('wajah').textContent = R.exprText(lastE); }
    const on = (gripT > performance.now() || gs) && !b.drag && b.camo > 0.5; grip.classList.toggle('on', !!on); if (on) grip.style.transform = 'translate(' + (b.x + b.u * 1.18) + 'px,' + (b.y - b.u * 0.55) + 'px)'; if (mode.tick) mode.tick(t); };
  requestAnimationFrame(loop); setInterval(clock, 5000);

  // ---- tombol unduh di halaman pengingat
  const btn = (e, id, en) => { e.dataset.id = id; e.dataset.en = en; e.textContent = T(id, en); e.hidden = false; };
  if (R.WebIngat) { const B = $('pasang'); btn(B, 'Unduh untuk Windows', 'Download for Windows'); B.classList.add('unduh'); B.onclick = () => { location.href = 'unduh/Rona-untuk-Windows.zip'; }; }
})();
