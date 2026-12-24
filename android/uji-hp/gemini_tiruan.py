#!/usr/bin/env python3
# Pengganti Gemini dan GitHub untuk percobaan: memeriksa bentuk permintaannya, lalu menjawab seperti yang ditulis di dokumentasi mereka
import base64, datetime, hashlib, json, math, re, struct, sys, threading, time, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
LOG = open(sys.argv[2] if len(sys.argv) > 2 else '/tmp/gemini.txt', 'a', buffering=1)
KEADAAN = {'mode': 'baik', 'live': 'baik', 'gagal': 0}; SIMPAN = LOG.name.rsplit('/', 1)[0]
REPO = '/repos/Bimo-Hadi/Shimeji-Desktop'; ISU = {}; BASI = 8  # daftar GitHub telat beberapa detik, seperti aslinya
JAWAB = {'pendek': ('besok aku ada kegiatan apa', 'semangat', 'Besok jam sembilan pagi kamu ada seminar proposal skripsi, Bimo. Semangat ya, kamu pasti bisa!'),
         'panjang': ('jelasin flow cytometry dong', 'senang', 'Flow cytometry itu cara menghitung dan memilah sel satu per satu. Selnya dialirkan melewati laser, lalu cahaya yang dipantulkan dibaca alatnya. Jadi kamu bisa tahu ukuran sel dan penanda di permukaannya, misalnya CD73 atau CD90 pada sel punca.')}
def bunyi(detik, hz=24000, nada=260):  # suara tiruan: nada dengan irama suku kata
    o = bytearray(); f = 0.0
    for i in range(int(detik * hz)):
        t = i / hz; a = max(math.sin(t * 2 * math.pi * 2.1), 0) ** 0.6 * (0.75 + 0.25 * math.sin(t * 9)); f += nada * (1 + 0.15 * math.sin(t * 3)) / hz; v = sum(math.sin(2 * math.pi * f * k) / k for k in (1, 2, 3, 5)) * 0.32 * a; o += struct.pack('<h', int(max(-1, min(1, v)) * 20000))
    return bytes(o)
SUARA = bunyi(float(sys.argv[3]) if len(sys.argv) > 3 else 7)
SUARA2 = bunyi(1.4) + b'\0\0' * 8400 + bunyi(1.7) + b'\0\0' * 10800 + bunyi(0.5, nada=150) + b'\0\0' * 6000 + bunyi(1.2, nada=150)  # Rona dua kalimat (sampai 3,45 detik), huskynya mulai di 3,90 detik
def galat(kode, status, pesan, rinci=None): return kode, {'error': {'code': kode, 'message': pesan, 'status': status, 'details': rinci or []}}
def isu(n, dibuat, judul, isi, buka=True): return {'number': n, 'title': judul, 'body': isi, 'state': 'open' if buka else 'closed', 'created_at': dibuat, 'html_url': 'https://github.com/Bimo-Hadi/Shimeji-Desktop/issues/%d' % n, 'user': {'login': 'Bimo-Hadi'}, 'labels': [{'name': 'pengingat'}]}
def hari(petunjuk, n):  # tanggal menurut jam di HP, dibaca dari petunjuk yang dikirim aplikasinya
    return re.findall(r'\d{4}-\d{2}-\d{2}', petunjuk.split('mulai hari ini:')[1])[n]
def teringat(petunjuk):  # yang diingat tentang Bimo, seperti yang dikirim aplikasinya
    return re.findall(r'\n\[i(\d+)\] ([^\n]*)', petunjuk)
class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    # ---------------- GitHub
    def izin(self):
        k = self.headers.get('Authorization', '').replace('Bearer ', ''); return 'tanpa' if not k else 'salah' if 'salah' in k else 'kurang' if 'kurang' in k else 'boleh'
    def github(self, cara):
        n = int(self.headers.get('Content-Length', 0)); b = json.loads(self.rfile.read(n)) if n else None; z = self.izin(); jalur = self.path.split('?')[0][len(REPO):]; LOG.write('GITHUB %s %s izin %s %s\n' % (cara, self.path[len(REPO):], z, json.dumps(b, ensure_ascii=False)[:300] if b is not None else ''))
        if z == 'salah': return self.kirim(401, {'message': 'Bad credentials'})
        if cara == 'GET': t = time.time() - BASI; return self.kirim(200, [isu(k, v['dibuat'], v['judul'], v['isi']) for k, v in sorted(ISU.items(), reverse=True) if v['t'] < t and not (v['tutup'] and v['tutup'] < t)])
        if z != 'boleh': return self.kirim(403 if z == 'kurang' else 401, {'message': 'Resource not accessible by personal access token'})
        if cara == 'POST' and jalur == '/issues':
            if not b or 'title' not in b: return self.kirim(422, {'message': 'Invalid request.\n\n"title" wasn\'t supplied.'})
            k = 41 + len(ISU); ISU[k] = {'judul': b['title'], 'isi': b.get('body', ''), 't': time.time(), 'tutup': 0, 'dibuat': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')}
            if KEADAAN.get('putus'): KEADAAN['putus'] = 0; self.connection.close(); return  # tercatat, tapi jawabannya hilang di jalan
            return self.kirim(201, isu(k, ISU[k]['dibuat'], b['title'], b.get('body', '')))
        m = re.fullmatch(r'/issues/(\d+)', jalur)
        if m and int(m[1]) in ISU and b.get('state') == 'closed': k = int(m[1]); ISU[k]['tutup'] = time.time(); return self.kirim(200, isu(k, ISU[k]['dibuat'], ISU[k]['judul'], ISU[k]['isi'], False))
        self.kirim(404, {'message': 'Not Found'})
    def do_PATCH(self): self.github('PATCH')
    # ---------------- Gemini
    def log_message(self, *a): pass
    def kirim(self, kode, isi, jenis='application/json; charset=UTF-8'):
        b = isi if isinstance(isi, bytes) else json.dumps(isi, ensure_ascii=False).encode(); self.send_response(kode); self.send_header('Content-Type', jenis); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        if self.path.startswith(REPO): return self.github('GET')
        if self.path.startswith('/ws/'): return self.langsung()
        if self.path.startswith('/atur?live='): KEADAAN['live'] = urllib.parse.unquote_plus(self.path.split('live=')[1]); LOG.write('--- live ' + KEADAAN['live'] + '\n'); return self.kirim(200, {})
        if self.path.startswith('/atur?gagal='): KEADAAN['gagal'] = int(self.path.split('gagal=')[1]); LOG.write('--- gagal %d kali\n' % KEADAAN['gagal']); return self.kirim(200, {})
        if self.path.startswith('/atur?putus'): KEADAAN['putus'] = 1; return self.kirim(200, {})
        if self.path.startswith('/atur'): KEADAAN['mode'], _, KEADAAN['judul'] = urllib.parse.unquote_plus(self.path.split('mode=')[1]).partition(':'); KEADAAN['judul'] = KEADAAN['judul'] or 'Seminar proposal skripsi'; LOG.write('--- mode ' + KEADAAN['mode'] + ' ' + KEADAAN['judul'] + '\n'); return self.kirim(200, {})
        k = self.headers.get('x-goog-api-key', ''); LOG.write('GET %s kunci %d huruf\n' % (self.path, len(k)))
        if 'salah' in k or len(k) < 20: return self.kirim(*galat(400, 'INVALID_ARGUMENT', 'API key not valid. Please pass a valid API key.', [{'@type': 'type.googleapis.com/google.rpc.ErrorInfo', 'reason': 'API_KEY_INVALID', 'domain': 'googleapis.com'}]))
        self.kirim(200, {'models': [{'name': 'models/gemini-3.8-flash', 'supportedGenerationMethods': ['generateContent']}]})
    def do_POST(self):
        if self.path.startswith(REPO): return self.github(self.headers.get('X-HTTP-Method-Override', 'POST'))
        n = int(self.headers.get('Content-Length', 0)); b = json.loads(self.rfile.read(n)); m = self.path.split('models/')[1].split(':')[0]; cara = self.path.split(':')[-1].split('?')[0]; mode = KEADAAN['mode']; g = b.get('generationConfig', {}); k = self.headers.get('x-goog-api-key', '')
        def catat(x): LOG.write('POST %s %s %d byte | %s\n' % (m, cara, n, x))
        if KEADAAN['gagal'] > 0: KEADAAN['gagal'] -= 1; catat('SAMBUNGAN DIPUTUS'); self.close_connection = True; self.connection.shutdown(2); return
        if 'salah' in k: catat('kunci salah'); return self.kirim(*galat(400, 'INVALID_ARGUMENT', 'API key not valid.', [{'reason': 'API_KEY_INVALID'}]))
        if 'tts' in m and 'multiSpeakerVoiceConfig' in g.get('speechConfig', {}):
            v = g['speechConfig']['multiSpeakerVoiceConfig']['speakerVoiceConfigs']; q = b['contents'][0]['parts']; benar = g.get('responseModalities') == ['AUDIO'] and len(v) == 2 and [x['speaker'] for x in v] == [x['speech_metadata']['speaker'] for x in q] and all('voiceName' in x['voiceConfig']['prebuiltVoiceConfig'] and 'style' in y['speech_metadata'] for x, y in zip(v, q)); catat('REKAMAN dua suara %s, %r / %r, bentuk %s' % ([x['voiceConfig']['prebuiltVoiceConfig']['voiceName'] for x in v], q[0]['text'], q[1]['text'], 'BENAR' if benar else 'SALAH'))
            if mode == 'suarahabis': return self.kirim(*galat(429, 'RESOURCE_EXHAUSTED', 'You exceeded your current quota', [{'violations': [{'quotaId': 'GenerateRequestsPerDayPerProjectPerModel-FreeTier'}]}]))
            w = b'RIFF' + struct.pack('<I', 36 + len(SUARA2)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, 24000, 48000, 2, 16) + b'data' + struct.pack('<I', len(SUARA2)) + SUARA2; return self.kirim(200, {'candidates': [{'content': {'parts': [{'inlineData': {'mimeType': 'audio/wav', 'data': base64.b64encode(w).decode()}}], 'role': 'model'}}]})
        if 'tts' in m:
            p = b['contents'][0]['parts'][0]; benar = g.get('responseModalities') == ['AUDIO'] and 'voice' in g['speechConfig']['voiceConfig'] and 'style' in p.get('speech_metadata', {}); catat('suara %s, gaya %r, teks %d huruf, bentuk %s' % (g['speechConfig']['voiceConfig'], p.get('speech_metadata'), len(p['text']), 'BENAR' if benar else 'SALAH'))
            if mode in ('suarahabis',): return self.kirim(*galat(429, 'RESOURCE_EXHAUSTED', 'You exceeded your current quota', [{'@type': 'type.googleapis.com/google.rpc.QuotaFailure', 'violations': [{'quotaId': 'GenerateRequestsPerDayPerProjectPerModel-FreeTier'}]}, {'retryDelay': '40s'}]))
            self.send_response(200); self.send_header('Content-Type', 'text/event-stream'); self.send_header('Transfer-Encoding', 'chunked'); self.end_headers()
            for i in range(0, len(SUARA), 24000 * 2):
                d = ('data: ' + json.dumps({'candidates': [{'content': {'parts': [{'inlineData': {'mimeType': 'audio/L16;codec=pcm;rate=24000', 'data': base64.b64encode(SUARA[i:i + 48000]).decode()}}], 'role': 'model'}}]}) + '\r\n\r\n').encode(); self.wfile.write(b'%x\r\n' % len(d) + d + b'\r\n'); self.wfile.flush(); time.sleep(1.9 if mode == 'suaralambat' else 5 if mode == 'suaramacet' else 0.25)
            self.wfile.write(b'0\r\n\r\n'); return
        p = b['contents'][-1]['parts']; s = b['systemInstruction']['parts'][0]['text']; ket = 'giliran %d, pikir %s, petunjuk %d huruf, pengingat %d baris, ingatan %s' % (len(b['contents']), g.get('thinkingConfig'), len(s), len(re.findall(r'\n\[\d+\] ', s)), [x[1][:40] for x in teringat(s)] if 'tulis baris INGAT' in s else 'MATI')
        if 'inlineData' in p[0]:
            w = base64.b64decode(p[0]['inlineData']['data']); open(SIMPAN + '/tanya_%d.%s' % (len(w), 'aac' if w[:1] == b'\xff' else 'wav'), 'wb').write(w)
        if 'inlineData' in p[0] and w[:4] != b'RIFF': ket += ', suara %s %d byte, kepala %s' % (p[0]['inlineData']['mimeType'], len(w), w[:2].hex())
        elif 'inlineData' in p[0]:
            hz, = struct.unpack('<I', w[24:28]); ket += ', suara %s %s %d Hz %.2f detik, panjang di kepala %s' % (p[0]['inlineData']['mimeType'], w[:4].decode(), hz, (len(w) - 44) / 2 / hz, 'cocok' if struct.unpack('<I', w[40:44])[0] == len(w) - 44 else 'SALAH')
        else: ket += ', tulisan %r' % p[0]['text']
        catat(ket)
        if mode == 'flashhabis' and m == 'gemini-3.8-flash' or mode == 'semuahabis': return self.kirim(*galat(429, 'RESOURCE_EXHAUSTED', 'Quota exceeded for metric: generate_content_free_tier_requests, limit: 20', [{'violations': [{'quotaId': 'GenerateRequestsPerDayPerProjectPerModel-FreeTier'}]}]))
        if mode == 'pensiun': return self.kirim(*galat(404, 'NOT_FOUND', 'models/%s is not found' % m))
        if mode == 'pikirsalah' and 'thinkingConfig' in g: return self.kirim(*galat(400, 'INVALID_ARGUMENT', 'Thinking level is not supported for this model.'))
        time.sleep(1.6)
        kalau = lambda t: self.kirim(200, {'candidates': [{'content': {'parts': [{'text': t}], 'role': 'model'}, 'finishReason': 'STOP', 'index': 0}]})
        if mode == 'ingat' or mode == 'ingatjam' and len(b['contents']) > 1 and 'LANJUT: ya' in b['contents'][-2]['parts'][0]['text']: return kalau('DENGAR: ingatkan aku besok jam sembilan ada seminar proposal\nSUASANA: semangat\nPENGINGAT: %s | %s | 09.00 | sekali\nJAWAB: Siap, sudah kucatat. Besok jam sembilan pagi ada %s. Semangat ya!' % (KEADAAN['judul'], hari(s, 1), KEADAAN['judul'].lower()))
        if mode == 'ingatjam': return kalau('DENGAR: ingatkan aku seminar dong\nSUASANA: senang\nLANJUT: ya\nJAWAB: Boleh! Seminarnya hari apa dan jam berapa?')
        if mode == 'dua': return kalau('DENGAR: ingatkan ganti medium tiap senin dan kamis jam dua siang\nSUASANA: senang\n**PENGINGAT:** Ganti medium sel | %s | 14:00 | tiap minggu\n**PENGINGAT:** Ganti medium sel | %s | 14:00 | tiap minggu\nHAPUS: -\nJAWAB: Beres! Tiap Senin dan Kamis jam dua siang kuingatkan ganti medium.' % (hari(s, 4), hari(s, 7)))
        if mode == 'pribadi': return kalau('DENGAR: ingatkan kontrol ke dokter gigi\nSUASANA: tenang\nPENGINGAT: Kontrol ke dokter gigi | %s | 16.30 | sekali | pribadi\nJAWAB: Kucatat ya, tiga hari lagi jam setengah lima sore. Yang ini kusimpan di HP ini saja.' % hari(s, 3))
        if mode == 'musik': return kalau('DENGAR: setelin musik buat belajar dua puluh lima menit\nSUASANA: semangat\nMUSIK: %s\nJAWAB: Siap, selamat belajar ya Bimo!' % KEADAAN['judul'])
        if mode == 'tingkah': return kalau('DENGAR: jadi transparan dong\nSUASANA: senang\nTINGKAH: %s\nJAWAB: Oke, aku jadi bening ya!' % KEADAAN['judul'])
        if mode == 'simpan': return kalau('DENGAR: inget ya %s\nSUASANA: senang\nINGAT: %s\nJAWAB: Oke, kuingat ya!' % (KEADAAN['judul'].lower(), KEADAAN['judul']))
        if mode == 'lupa': k = [x[0] for x in teringat(s) if KEADAAN['judul'].lower() in x[1].lower()]; return kalau('DENGAR: lupain aja\nSUASANA: senang\nLUPA: %s\nJAWAB: Oke, sudah kulupakan.' % (k[0] if k else '777'))
        if mode == 'ganti': k = [x[0] for x in teringat(s) if 'skripsi' in x[1].lower()]; return kalau('DENGAR: skripsiku ganti topik\nSUASANA: senang\nLUPA: %s\nINGAT: %s\nJAWAB: Oke, topik barunya kuingat ya!' % (k[0] if k else '777', KEADAAN['judul']))
        if mode == 'tanyaingat': k = teringat(s); return kalau('DENGAR: kamu inget apa soal aku\nSUASANA: senang\nJAWAB: %s' % ('Yang kuingat: ' + '; '.join(x[1] for x in k) if k else 'Belum ada yang kuingat.'))
        if mode == 'nama': return kalau('DENGAR: namamu sekarang Mimi ya\nSUASANA: senang\nNAMA: rona | Mimi\nNAMA: bimo | Kak Bimo\nJAWAB: Asyik, mulai sekarang aku Mimi!')
        if mode == 'cari' and 'Potongan obrolan lama' not in s: return kalau('DENGAR: waktu itu aku nanya apa soal flow cytometry\nCARI: flow cytometry sel')
        if mode == 'cari': k = s.split('Potongan obrolan lama')[1].split('\n\n')[0]; LOG.write('OBROLAN LAMA ' + k[:300].replace('\n', ' / ') + '\n'); return kalau('DENGAR: waktu itu aku nanya apa soal flow cytometry\nSUASANA: senang\nJAWAB: %s' % ('Kamu minta dijelaskan flow cytometry, cara menghitung sel satu per satu.' if 'Flow cytometry itu' in k else 'Belum ketemu.'))
        if mode == 'lewat': return kalau('DENGAR: ingatkan aku tadi pagi\nSUASANA: senang\nPENGINGAT: Rapat lab | 2026-01-05 | 08.00 | sekali\nJAWAB: Sudah kucatat!')
        if mode == 'bohong': return kalau('DENGAR: ingatkan rapat\nSUASANA: senang\nPENGINGAT: Rapat lab | besok | 8 pagi | sekali\nJAWAB: Sudah kucatat!')
        if mode == 'hapus':
            k = re.search(r'\[(\d+)\] ' + re.escape(KEADAAN['judul']), s); return kalau('DENGAR: itu batal\nSUASANA: tenang\nHAPUS: %s\nJAWAB: Oke, pengingat %s sudah kuhapus.' % (k[1] if k else '77', KEADAAN['judul'].lower()))
        d, u, j = JAWAB['panjang' if mode == 'panjang' else 'pendek']; t = 'DENGAR: %s\nSUASANA: %s\nJAWAB: %s' % (d if 'inlineData' in p[0] else p[0]['text'], u, j)
        self.kirim(200, {'candidates': [{'content': {'parts': [{'text': 'pikiran', 'thought': True}, {'text': t}], 'role': 'model'}, 'finishReason': 'STOP', 'index': 0}], 'usageMetadata': {}})
    # ---------------- Gemini Live: WebSocket dua arah
    def langsung(self):
        self.close_connection = True; c = self.connection; L = lambda x: LOG.write('LIVE %s\n' % x); acc = base64.b64encode(hashlib.sha1((self.headers['Sec-WebSocket-Key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest()).decode(); self.wfile.write(('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n').encode()); self.wfile.flush(); kunci = threading.Lock()
        def kirim(d, op=2):
            d = d if isinstance(d, bytes) else json.dumps(d, ensure_ascii=False).encode(); n = len(d); h = bytes([128 | op]) + (bytes([n]) if n < 126 else b'\x7e' + struct.pack('>H', n) if n < 65536 else b'\x7f' + struct.pack('>Q', n))
            with kunci: c.sendall(h + d)
        def tutup(kode, sebab): L('ditutup server %d %s' % (kode, sebab)); kirim(struct.pack('>H', kode) + sebab.encode(), 8); time.sleep(0.3)
        def baca():
            while True:
                a = self.rfile.read(2)
                if len(a) < 2: return None
                n = a[1] & 127; n = struct.unpack('>H', self.rfile.read(2))[0] if n == 126 else struct.unpack('>Q', self.rfile.read(8))[0] if n == 127 else n; m = self.rfile.read(4); d = self.rfile.read(n); d = (int.from_bytes(d, 'big') ^ int.from_bytes((m * (n // 4 + 1))[:n], 'big')).to_bytes(n, 'big') if n else b''
                if a[0] & 15 == 8: L('ditutup aplikasi'); return None
                if a[0] & 15 == 9: kirim(d, 10); continue
                if a[0] & 15 == 1: return json.loads(d)
        try:
            s = baca()['setup']; mode = KEADAAN['live']; g = s.get('generationConfig', {}); F = s['tools'][0]['functionDeclarations']; pet = s['systemInstruction']['parts'][0]['text']
            if mode == 'cara' and any('behavior' in f for f in F): return tutup(1007, "Invalid JSON payload received. Unknown name \"behavior\" at 'setup.tools[0].function_declarations[0]': Cannot find field.")
            if mode == 'jatah': return tutup(1011, 'You exceeded your current quota, please check your plan and billing details.')
            if mode == 'diam': time.sleep(30); return
            benar = s['model'] == 'models/gemini-3.8-live' and g.get('responseModalities') == ['AUDIO'] and 'voiceName' in g['speechConfig']['voiceConfig']['prebuiltVoiceConfig'] and s['realtimeInputConfig']['automaticActivityDetection']['disabled'] is True and 'inputAudioTranscription' in s and len(F) == 8 and 'key=' in self.path
            L('tersambung, kunci %d huruf, bentuk %s, petunjuk %d huruf, ingatan %s' % (len(self.path.split('key=')[1]), 'BENAR' if benar else 'SALAH ' + json.dumps(s)[:900], len(pet), [x[1][:40] for x in teringat(pet)])); time.sleep(0.4); kirim({'setupComplete': {}}); pcm = b''; mulai = 0; giliran = 0
            def jawab(dengar, teks, detik=None):
                if dengar: kirim({'serverContent': {'inputTranscription': {'text': dengar}}})
                time.sleep(0.5); K = teks.split(' '); n = len(teks) * 0.062 if detik is None else detik; S = bunyi(n); per = 4800; B = [S[i:i + per * 2] for i in range(0, len(S), per * 2)]; cepat = 1.6 if mode == 'pelan' else 0.35
                for i, x in enumerate(B):
                    if i * len(K) // len(B) != (i - 1) * len(K) // len(B) or i == 0: a, z = i * len(K) // len(B), (i + 1) * len(K) // len(B); kirim({'serverContent': {'outputTranscription': {'text': (' ' if a else '') + ' '.join(K[a:max(z, a + 1)])}}}) if K[a:max(z, a + 1)] else None
                    kirim({'serverContent': {'modelTurn': {'parts': [{'inlineData': {'mimeType': 'audio/pcm;rate=24000', 'data': base64.b64encode(x).decode()}}]}}}); time.sleep(per / 24000 * cepat)
                    if mode == 'putustengah' and i == len(B) // 2: L('diputus di tengah jawaban'); c.shutdown(2); c.close(); raise ConnectionError
                kirim({'serverContent': {'generationComplete': True}}); kirim({'serverContent': {'turnComplete': True}, 'usageMetadata': {'totalTokenCount': 900}}); L('dijawab: ' + teks[:80])
            def tugas(nama, isi):
                kirim({'toolCall': {'functionCalls': [{'id': 'f%d' % giliran, 'name': nama, 'args': isi}]}}); o = baca()
                while o and 'toolResponse' not in o: o = baca()
                r = o['toolResponse']['functionResponses'][0]; L('tugas %s %s -> %s %s' % (nama, json.dumps(isi, ensure_ascii=False), r['id'], json.dumps(r['response'], ensure_ascii=False)[:260])); return r['response']['result']
            while True:
                o = baca()
                if o is None: return
                r = o.get('realtimeInput')
                if r is None: L('pesan lain ' + json.dumps(o)[:200]); continue
                if 'activityStart' in r: pcm = b''; mulai = time.time(); continue
                if 'audio' in r: pcm += base64.b64decode(r['audio']['data']); continue
                mode = KEADAAN['live']; mode, _, judul = mode.partition(':'); giliran += 1; tulisan = r.get('text'); L('giliran %d: %s, mode %s' % (giliran, 'tulisan %r' % tulisan if tulisan else 'suara %.2f detik, diterima selama %.2f detik' % (len(pcm) / 32000, time.time() - mulai), mode))
                if mode == 'bisu': time.sleep(20); return
                if mode == 'putus': c.shutdown(2); c.close(); return
                if mode == 'ingatjam' and giliran == 1: jawab('ingatkan aku seminar dong', 'Boleh! Seminarnya hari apa dan jam berapa?')
                elif mode in ('ingatjam', 'ingat'): h = tugas('catat_pengingat', {'judul': judul or 'Seminar proposal skripsi', 'tanggal': hari(pet, 1), 'jam': '09.00', 'ulangi': 'sekali'}); jawab('besok jam sembilan', 'Siap, besok jam sembilan pagi sudah kucatat. Semangat ya, Bimo!' if h.startswith('berhasil') else 'Belum bisa kucatat.')
                elif mode == 'tugasputus': tugas('catat_pengingat', {'judul': judul or 'Rapat lab', 'tanggal': hari(pet, 2), 'jam': '10:30'}); c.shutdown(2); c.close(); return
                elif mode == 'lewat': h = tugas('catat_pengingat', {'judul': 'Rapat', 'tanggal': '2026-01-05', 'jam': '08.00'}); jawab('ingatkan aku tadi pagi', 'Waktunya sudah lewat, mau kuingatkan kapan?' if 'lewat' in h else 'SALAH')
                elif mode == 'hapus': k = re.search(r'\[(\d+)\] ' + re.escape(judul), pet); h = tugas('hapus_pengingat', {'nomor': int(k[1]) if k else 77}); jawab('batalin ya', 'Oke, sudah kuhapus.' if h.startswith('berhasil') else 'Belum bisa kuhapus.')
                elif mode == 'musik': h = tugas('setel_musik', {'musik': judul or 'fokus', 'menit': 25}); jawab('setelin musik buat belajar', 'Siap, selamat belajar ya!' if h.startswith('berhasil') else h)
                elif mode == 'tingkah': h = tugas('lakukan', {'tingkah': judul or 'joget'}); jawab('joget dong', 'Siap, lihat aku ya!' if h.startswith('berhasil') else h)
                elif mode == 'simpan': h = tugas('simpan_ingatan', {'isi': judul}); q = re.search(r'nomornya i(\d+)', h); KEADAAN['nomorIngat'] = q[1] if q else KEADAAN.get('nomorIngat', '777'); jawab('inget ya ' + judul.lower(), 'Oke, kuingat ya!' if h.startswith('berhasil') else 'Yang itu nggak bisa kusimpan.')
                elif mode == 'lupa': k = [x[0] for x in teringat(pet) if judul.lower() in x[1].lower()]; h = tugas('hapus_ingatan', {'nomor': int(k[0] if k else KEADAAN.get('nomorIngat', 777))}); jawab('lupain aja', 'Oke, sudah kulupakan.' if h.startswith('berhasil') else 'Itu nggak ada di ingatanku.')
                elif mode == 'tanyaingat': k = teringat(pet); jawab('kamu inget apa soal aku', 'Yang kuingat: ' + '; '.join(x[1] for x in k) if k else 'Belum ada yang kuingat.')
                elif mode == 'nama': h = tugas('ganti_nama', {'siapa': 'rona', 'nama': 'Mimi'}); jawab('namamu Mimi ya', 'Asyik, sekarang namaku Mimi!' if h.startswith('berhasil') else h)
                elif mode == 'cari': h = tugas('cari_obrolan', {'kata': 'flow cytometry'}); jawab('dulu aku nanya apa', 'Kamu pernah minta dijelaskan flow cytometry.' if 'low cytometry' in h else 'Belum ketemu catatannya.')
                elif mode == 'diamsaja': tugas('setel_musik', {'musik': 'santai'}); kirim({'serverContent': {'turnComplete': True}})
                elif mode == 'panjang': jawab(JAWAB['panjang'][0], JAWAB['panjang'][2])
                else: jawab('' if tulisan else JAWAB['pendek'][0], JAWAB['pendek'][2])
        except (ConnectionError, OSError, TypeError) as e: L('putus: %r' % e)
ThreadingHTTPServer(('0.0.0.0', int(sys.argv[1]) if len(sys.argv) > 1 else 8321), H).serve_forever()
