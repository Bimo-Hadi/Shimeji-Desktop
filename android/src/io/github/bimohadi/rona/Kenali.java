package io.github.bimohadi.rona;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.media.AudioFormat;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Log;
import java.io.IOException;
import java.io.OutputStream;
import java.util.List;

/** Mengenali ucapan dengan mesin bawaan HP, untuk waktu internetnya mati. Tidak semua HP punya bahasa Indonesia untuk ini, jadi gagalnya selalu ditangani. */
final class Kenali implements RecognitionListener {
    interface Hasil { void keras(float v); void teks(String t); void gagal(); }
    private final Handler u = new Handler(Looper.getMainLooper()); private SpeechRecognizer r; private final Hasil h; private boolean selesai; private String sementara = ""; private ParcelFileDescriptor pipa;

    static boolean ada(Context c) { try { return Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(c) || SpeechRecognizer.isRecognitionAvailable(c); } catch (RuntimeException e) { return false; } }
    /** rekaman yang sudah jadi hanya bisa dikenali di Android 13 ke atas */
    static boolean bisaRekaman(Context c) { try { return Build.VERSION.SDK_INT >= 33 && SpeechRecognizer.isOnDeviceRecognitionAvailable(c); } catch (RuntimeException e) { return false; } }

    /** wav = rekaman 16 kHz yang mau dikenali, atau null untuk mendengarkan lewat mikrofon. Dipanggil dari benang utama */
    @SuppressLint("NewApi") Kenali(Context c, boolean en, byte[] wav, Hasil h) {
        this.h = h; Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_LANGUAGE, en ? "en-US" : "id-ID").putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true).putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1).putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, c.getPackageName());
        try {
            r = Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(c) ? SpeechRecognizer.createOnDeviceSpeechRecognizer(c) : SpeechRecognizer.createSpeechRecognizer(c); r.setRecognitionListener(this);
            if (wav != null) { int[] w = Suara.wav(wav); if (w == null) { gagal("rekaman"); return; } ParcelFileDescriptor[] p = ParcelFileDescriptor.createPipe(); pipa = p[0]; new Thread(() -> { try (OutputStream o = new ParcelFileDescriptor.AutoCloseOutputStream(p[1])) { o.write(wav, w[1], w[2]); } catch (IOException e) { Log.i("Rona", "rekaman ke pengenal: " + e); } }, "Kenali").start();
                i.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE, p[0]).putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_CHANNEL_COUNT, 1).putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_ENCODING, AudioFormat.ENCODING_PCM_16BIT).putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_SAMPLING_RATE, w[0]); }
            r.startListening(i); u.postDelayed(() -> { if (sementara.isEmpty()) gagal("terlalu lama"); else jadi(sementara); }, wav == null ? 16000 : 9000);
        } catch (RuntimeException | IOException e) { gagal(String.valueOf(e)); }
    }
    /** cukup, kenali yang sudah terdengar */
    void cukup() { if (!selesai && r != null) try { r.stopListening(); } catch (RuntimeException e) { gagal(String.valueOf(e)); } }
    void batal() { beres(); }

    private void beres() { if (selesai) return; selesai = true; u.removeCallbacksAndMessages(null); if (r != null) try { r.destroy(); } catch (RuntimeException e) { Log.i("Rona", "pengenal: " + e); } if (pipa != null) try { pipa.close(); } catch (IOException e) { /* sudah ditutup */ } }
    private void gagal(String sebab) { if (selesai) return; Log.i("Rona", "pengenal suara HP: " + sebab); beres(); u.post(h::gagal); }
    private void jadi(String t) { if (selesai) return; beres(); final String q = t.trim(); u.post(() -> { if (q.isEmpty()) h.gagal(); else h.teks(q); }); }
    private static String satu(Bundle b) { List<String> l = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); return l == null || l.isEmpty() || l.get(0) == null ? "" : l.get(0); }

    @Override public void onReadyForSpeech(Bundle b) { } @Override public void onBeginningOfSpeech() { } @Override public void onBufferReceived(byte[] b) { } @Override public void onEndOfSpeech() { } @Override public void onEvent(int a, Bundle b) { }
    @Override public void onRmsChanged(float db) { if (!selesai) h.keras(Math.min(Math.max((db + 1) / 9, 0), 1)); }
    @Override public void onPartialResults(Bundle b) { String t = satu(b); if (!t.isEmpty()) sementara = t; }
    @Override public void onResults(Bundle b) { String t = satu(b); jadi(t.isEmpty() ? sementara : t); }
    @Override public void onError(int k) { if (!sementara.isEmpty()) jadi(sementara); else gagal("kode " + k); }
}
