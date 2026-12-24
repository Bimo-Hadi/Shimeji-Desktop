#!/usr/bin/env python3
# Pengganti Gemini untuk percobaan: memeriksa bentuk permintaannya, lalu menjawab seperti yang ditulis di dokumentasi Google
import base64, json, math, struct, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
LOG = open(sys.argv[2] if len(sys.argv) > 2 else '/tmp/gemini.txt', 'a', buffering=1)
KEADAAN = {'mode': 'baik'}
JAWAB = {'pendek': ('besok aku ada kegiatan apa', 'semangat', 'Besok jam sembilan pagi kamu ada seminar proposal skripsi, Bimo. Semangat ya, kamu pasti bisa!'),
         'panjang': ('jelasin flow cytometry dong', 'senang', 'Flow cytometry itu cara menghitung dan memilah sel satu per satu. Selnya dialirkan melewati laser, lalu cahaya yang dipantulkan dibaca alatnya. Jadi kamu bisa tahu ukuran sel dan penanda di permukaannya, misalnya CD73 atau CD90 pada sel punca.')}
def bunyi(detik, hz=24000):  # suara tiruan: nada dengan irama suku kata
    o = bytearray(); f = 0.0
    for i in range(int(detik * hz)):
        t = i / hz; a = max(math.sin(t * 2 * math.pi * 2.1), 0) ** 0.6 * (0.75 + 0.25 * math.sin(t * 9)); f += (260 + 40 * math.sin(t * 3)) / hz; v = sum(math.sin(2 * math.pi * f * k) / k for k in (1, 2, 3, 5)) * 0.32 * a; o += struct.pack('<h', int(max(-1, min(1, v)) * 20000))
    return bytes(o)
SUARA = bunyi(7)
def galat(kode, status, pesan, rinci=None): return kode, {'error': {'code': kode, 'message': pesan, 'status': status, 'details': rinci or []}}
class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def kirim(self, kode, isi, jenis='application/json; charset=UTF-8'):
        b = isi if isinstance(isi, bytes) else json.dumps(isi, ensure_ascii=False).encode(); self.send_response(kode); self.send_header('Content-Type', jenis); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        if self.path.startswith('/atur'): KEADAAN['mode'] = self.path.split('mode=')[1]; LOG.write('--- mode ' + KEADAAN['mode'] + '\n'); return self.kirim(200, {})
        k = self.headers.get('x-goog-api-key', ''); LOG.write('GET %s kunci %d huruf\n' % (self.path, len(k)))
        if 'salah' in k or len(k) < 20: return self.kirim(*galat(400, 'INVALID_ARGUMENT', 'API key not valid. Please pass a valid API key.', [{'@type': 'type.googleapis.com/google.rpc.ErrorInfo', 'reason': 'API_KEY_INVALID', 'domain': 'googleapis.com'}]))
        self.kirim(200, {'models': [{'name': 'models/gemini-3.8-flash', 'supportedGenerationMethods': ['generateContent']}]})
    def do_POST(self):
        n = int(self.headers.get('Content-Length', 0)); b = json.loads(self.rfile.read(n)); m = self.path.split('models/')[1].split(':')[0]; cara = self.path.split(':')[-1].split('?')[0]; mode = KEADAAN['mode']; g = b.get('generationConfig', {}); k = self.headers.get('x-goog-api-key', '')
        def catat(x): LOG.write('POST %s %s %d byte | %s\n' % (m, cara, n, x))
        if 'salah' in k: catat('kunci salah'); return self.kirim(*galat(400, 'INVALID_ARGUMENT', 'API key not valid.', [{'reason': 'API_KEY_INVALID'}]))
        if 'tts' in m:
            p = b['contents'][0]['parts'][0]; benar = g.get('responseModalities') == ['AUDIO'] and 'voice' in g['speechConfig']['voiceConfig'] and 'style' in p.get('speech_metadata', {}); catat('suara %s, gaya %r, teks %d huruf, bentuk %s' % (g['speechConfig']['voiceConfig'], p.get('speech_metadata'), len(p['text']), 'BENAR' if benar else 'SALAH'))
            if mode in ('suarahabis',): return self.kirim(*galat(429, 'RESOURCE_EXHAUSTED', 'You exceeded your current quota', [{'@type': 'type.googleapis.com/google.rpc.QuotaFailure', 'violations': [{'quotaId': 'GenerateRequestsPerDayPerProjectPerModel-FreeTier'}]}, {'retryDelay': '40s'}]))
            self.send_response(200); self.send_header('Content-Type', 'text/event-stream'); self.send_header('Transfer-Encoding', 'chunked'); self.end_headers()
            for i in range(0, len(SUARA), 24000 * 2):
                d = ('data: ' + json.dumps({'candidates': [{'content': {'parts': [{'inlineData': {'mimeType': 'audio/L16;codec=pcm;rate=24000', 'data': base64.b64encode(SUARA[i:i + 48000]).decode()}}], 'role': 'model'}}]}) + '\r\n\r\n').encode(); self.wfile.write(b'%x\r\n' % len(d) + d + b'\r\n'); self.wfile.flush(); time.sleep(0.25)
            self.wfile.write(b'0\r\n\r\n'); return
        p = b['contents'][-1]['parts']; s = b['systemInstruction']['parts'][0]['text']; ket = 'giliran %d, pikir %s, petunjuk %d huruf, pengingat %d baris' % (len(b['contents']), g.get('thinkingConfig'), len(s), s.count('\n- '))
        if 'inlineData' in p[0]:
            w = base64.b64decode(p[0]['inlineData']['data']); hz, = struct.unpack('<I', w[24:28]); ket += ', suara %s %s %d Hz %.2f detik, panjang di kepala %s' % (p[0]['inlineData']['mimeType'], w[:4].decode(), hz, (len(w) - 44) / 2 / hz, 'cocok' if struct.unpack('<I', w[40:44])[0] == len(w) - 44 else 'SALAH')
        else: ket += ', tulisan %r' % p[0]['text']
        catat(ket)
        if mode == 'flashhabis' and m == 'gemini-3.8-flash' or mode == 'semuahabis': return self.kirim(*galat(429, 'RESOURCE_EXHAUSTED', 'Quota exceeded for metric: generate_content_free_tier_requests, limit: 20', [{'violations': [{'quotaId': 'GenerateRequestsPerDayPerProjectPerModel-FreeTier'}]}]))
        if mode == 'pensiun': return self.kirim(*galat(404, 'NOT_FOUND', 'models/%s is not found' % m))
        if mode == 'pikirsalah' and 'thinkingConfig' in g: return self.kirim(*galat(400, 'INVALID_ARGUMENT', 'Thinking level is not supported for this model.'))
        time.sleep(1.6); d, u, j = JAWAB['panjang' if mode == 'panjang' else 'pendek']; t = 'DENGAR: %s\nSUASANA: %s\nJAWAB: %s' % (d if 'inlineData' in p[0] else p[0]['text'], u, j)
        self.kirim(200, {'candidates': [{'content': {'parts': [{'text': 'pikiran', 'thought': True}, {'text': t}], 'role': 'model'}, 'finishReason': 'STOP', 'index': 0}], 'usageMetadata': {}})
ThreadingHTTPServer(('0.0.0.0', int(sys.argv[1]) if len(sys.argv) > 1 else 8321), H).serve_forever()
