package io.github.bimohadi.rona;

import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaFormat;
import android.os.SystemClock;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;

/** Mengecilkan rekaman pertanyaan sebelum dikirim, dari 32 KB menjadi sekitar 4 KB tiap detik, supaya cepat sampai walaupun internetnya pelan. */
final class Rekaman {
    private Rekaman() { }

    /** WAV 16 kHz menjadi AAC, atau null kalau HP-nya tidak bisa */
    static byte[] aac(byte[] wav) {
        int[] w = Suara.wav(wav); if (w == null || w[0] != 16000 || w[2] < 3200) return null; MediaCodec d = null; ByteArrayOutputStream o = new ByteArrayOutputStream(wav.length / 6);
        try {
            MediaFormat f = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, w[0], 1); f.setInteger(MediaFormat.KEY_BIT_RATE, 32000); f.setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC); f.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 8192);
            d = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC); d.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE); d.start(); MediaCodec.BufferInfo b = new MediaCodec.BufferInfo(); int i = w[1], ujung = w[1] + w[2]; boolean habis = false; long batas = SystemClock.elapsedRealtime() + 5000;
            while (SystemClock.elapsedRealtime() < batas) {
                if (!habis) { int k = d.dequeueInputBuffer(4000); if (k >= 0) { ByteBuffer q = d.getInputBuffer(k); if (q == null) return null; q.clear(); int n = Math.min(Math.min(q.remaining(), 4096), ujung - i) & ~1; long t = (i - w[1]) / 2 * 1000000L / w[0]; if (n <= 0) { d.queueInputBuffer(k, 0, 0, t, MediaCodec.BUFFER_FLAG_END_OF_STREAM); habis = true; } else { q.put(wav, i, n); d.queueInputBuffer(k, 0, n, t, 0); i += n; } } }
                int k = d.dequeueOutputBuffer(b, habis ? 10000 : 0); if (k < 0) continue; ByteBuffer q = d.getOutputBuffer(k); if (q != null && b.size > 0 && (b.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0) { byte[] x = new byte[b.size]; q.position(b.offset); q.get(x); o.write(kepala(x.length)); o.write(x); } d.releaseOutputBuffer(k, false); if ((b.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) return o.size() > 200 ? o.toByteArray() : null;
            }
        } catch (IOException | RuntimeException e) { Log.i("Rona", "rekaman dikirim apa adanya: " + e); } finally { if (d != null) d.release(); } return null;
    }
    /** kepala ADTS untuk satu potong AAC-LC 16 kHz satu saluran */
    private static byte[] kepala(int isi) { int n = isi + 7; return new byte[]{(byte) 0xff, (byte) 0xf1, (byte) (1 << 6 | 8 << 2), (byte) (1 << 6 | n >> 11), (byte) (n >> 3), (byte) ((n & 7) << 5 | 0x1f), (byte) 0xfc}; }
}
