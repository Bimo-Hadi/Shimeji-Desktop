package io.github.bimohadi.rona;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLPeerUnverifiedException;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

/** Sambungan WebSocket kecil (RFC 6455): satu saluran yang tetap terbuka, untuk mengirim dan menerima suara bersamaan. */
final class Kabel {
    interface Pendengar { void pesan(String t); }
    /** server menolak sebelum atau sesudah tersambung. kode = kode HTTP, atau kode penutup WebSocket */
    static final class Ditolak extends IOException { final int kode; Ditolak(int kode, String sebab) { super(kode + " " + sebab); this.kode = kode; } }
    private static final int SEPI = 12000, MAKS = 32 << 20;
    private final Socket s; private final InputStream masuk; private final OutputStream keluar; private final SecureRandom acak = new SecureRandom(); private volatile boolean ditutup;

    private Kabel(Socket s) throws IOException { this.s = s; masuk = new BufferedInputStream(s.getInputStream(), 65536); keluar = s.getOutputStream(); }

    /** alamat = ws:// atau wss://. tunggu = batas waktu tiap langkah, dalam milidetik */
    static Kabel buka(String alamat, int tunggu) throws IOException {
        URI u = URI.create(alamat); String host = u.getHost(); boolean aman = !"ws".equals(u.getScheme()); int port = u.getPort() > 0 ? u.getPort() : aman ? 443 : 80; Socket s = sambung(host, port, tunggu); boolean jadi = false;
        try {
            s.setTcpNoDelay(true); s.setSoTimeout(tunggu); if (aman) { SSLSocket t = (SSLSocket) ((SSLSocketFactory) SSLSocketFactory.getDefault()).createSocket(s, host, port, true); s = t; SSLParameters p = t.getSSLParameters(); p.setEndpointIdentificationAlgorithm("HTTPS"); t.setSSLParameters(p); t.startHandshake(); if (!HttpsURLConnection.getDefaultHostnameVerifier().verify(host, t.getSession())) throw new SSLPeerUnverifiedException(host); }
            Kabel k = new Kabel(s); k.salam(u, host, port, aman); s.setSoTimeout(SEPI); jadi = true; return k;
        } finally { if (!jadi) try { s.close(); } catch (IOException e) { /* memang gagal */ } }
    }
    // Alamat IPv4 dan IPv6 dicoba bergantian dengan batas pendek, jadi jaringan yang IPv6-nya rusak tidak membuat lama menunggu
    private static Socket sambung(String host, int port, int tunggu) throws IOException {
        List<InetAddress> a = new ArrayList<>(), b = new ArrayList<>(), l = new ArrayList<>(); InetAddress[] semua = InetAddress.getAllByName(host); boolean enam = semua[0] instanceof Inet6Address; for (InetAddress q : semua) (q instanceof Inet6Address == enam ? a : b).add(q); for (int i = 0; i < Math.max(a.size(), b.size()); i++) { if (i < a.size()) l.add(a.get(i)); if (i < b.size()) l.add(b.get(i)); }
        IOException g = null; long batas = System.nanoTime() + tunggu * 1000000L * 2; for (int i = 0; i < l.size() && i < 5; i++) { if (System.nanoTime() > batas) break; Socket s = new Socket(); try { s.connect(new InetSocketAddress(l.get(i), port), l.size() > 1 ? Math.min(tunggu, 2500) : tunggu); return s; } catch (IOException e) { g = e; s.close(); } } throw g == null ? new IOException("tidak ada alamat") : g;
    }

    private void salam(URI u, String host, int port, boolean aman) throws IOException {
        byte[] b = new byte[16]; acak.nextBytes(b); String kunci = Base64.getEncoder().encodeToString(b), jalur = u.getRawPath() + (u.getRawQuery() == null ? "" : "?" + u.getRawQuery());
        keluar.write(("GET " + jalur + " HTTP/1.1\r\nHost: " + host + (port == (aman ? 443 : 80) ? "" : ":" + port) + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: " + kunci + "\r\nSec-WebSocket-Version: 13\r\nUser-Agent: Rona\r\n\r\n").getBytes(StandardCharsets.US_ASCII)); keluar.flush();
        String kepala = baris(); int kode; try { kode = Integer.parseInt(kepala.split(" ")[1]); } catch (RuntimeException e) { throw new IOException("jawaban aneh: " + kepala); } String terima = ""; int panjang = 0; for (String q; !(q = baris()).isEmpty(); ) { int i = q.indexOf(':'); if (i < 0) continue; String n = q.substring(0, i).trim().toLowerCase(Locale.ROOT), v = q.substring(i + 1).trim(); if (n.equals("sec-websocket-accept")) terima = v; if (n.equals("content-length")) try { panjang = Integer.parseInt(v); } catch (NumberFormatException e) { /* tidak penting */ } }
        if (kode != 101) { byte[] isi = new byte[Math.min(Math.max(panjang, 0), 4000)]; int o = 0; try { for (int n; o < isi.length && (n = masuk.read(isi, o, isi.length - o)) > 0; ) o += n; } catch (IOException e) { /* cukup kodenya */ } throw new Ditolak(kode, new String(isi, 0, o, StandardCharsets.UTF_8).replaceAll("\\s+", " ")); }
        try { if (!Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-1").digest((kunci + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII))).equals(terima)) throw new IOException("salamnya tidak cocok"); } catch (GeneralSecurityException e) { throw new IOException(e); }
    }
    private String baris() throws IOException { ByteArrayOutputStream o = new ByteArrayOutputStream(); for (int c; (c = masuk.read()) != '\n'; ) { if (c < 0) throw new EOFException("terputus waktu menyapa"); if (c != '\r') o.write(c); if (o.size() > 16384) throw new IOException("kepala terlalu panjang"); } return o.toString("UTF-8"); }

    void kirim(String t) throws IOException { bingkai(1, t.getBytes(StandardCharsets.UTF_8)); }
    private synchronized void bingkai(int jenis, byte[] d) throws IOException {
        if (ditutup) throw new IOException("sudah ditutup"); int n = d.length, k = n < 126 ? 2 : n < 65536 ? 4 : 10; byte[] o = new byte[k + 4 + n], m = new byte[4]; acak.nextBytes(m); o[0] = (byte) (0x80 | jenis); if (n < 126) o[1] = (byte) (0x80 | n); else if (n < 65536) { o[1] = (byte) (0x80 | 126); o[2] = (byte) (n >> 8); o[3] = (byte) n; } else { o[1] = (byte) (0x80 | 127); for (int i = 0; i < 8; i++) o[2 + i] = (byte) ((long) n >> 8 * (7 - i)); }
        System.arraycopy(m, 0, o, k, 4); for (int i = 0; i < n; i++) o[k + 4 + i] = (byte) (d[i] ^ m[i & 3]); keluar.write(o); keluar.flush();
    }

    private int satu() throws IOException { int b = masuk.read(); if (b < 0) throw new EOFException("terputus"); return b; }
    /** Mendengarkan sampai sambungannya putus, di benang pemanggil. Selalu berakhir dengan IOException; Ditolak kalau servernya yang menutup */
    void dengar(Pendengar l) throws IOException {
        ByteArrayOutputStream sisa = new ByteArrayOutputStream(); boolean ditanya = false;
        while (true) {
            int b0; try { b0 = satu(); } catch (SocketTimeoutException e) { if (ditanya) throw new IOException("tidak ada jawaban"); ditanya = true; bingkai(9, new byte[0]); continue; } ditanya = false; // sepi: ditanya dulu apakah masih tersambung
            int b1 = satu(), jenis = b0 & 15; long n = b1 & 127; if (n == 126) n = satu() << 8 | satu(); else if (n == 127) { n = 0; for (int i = 0; i < 8; i++) n = n << 8 | satu(); } if (n < 0 || n + sisa.size() > MAKS) throw new IOException("pesan terlalu besar"); byte[] m = null; if ((b1 & 128) != 0) { m = new byte[4]; for (int i = 0; i < 4; i++) m[i] = (byte) satu(); }
            byte[] d = new byte[(int) n]; for (int o = 0; o < d.length; ) { int k = masuk.read(d, o, d.length - o); if (k < 0) throw new EOFException("terputus"); o += k; } if (m != null) for (int i = 0; i < d.length; i++) d[i] ^= m[i & 3];
            if (jenis == 9) { bingkai(10, d); continue; } if (jenis == 10) continue;
            if (jenis == 8) { int kode = d.length > 1 ? (d[0] & 255) << 8 | d[1] & 255 : 1005; String t = d.length > 2 ? new String(d, 2, d.length - 2, StandardCharsets.UTF_8) : ""; try { bingkai(8, d.length > 1 ? new byte[]{d[0], d[1]} : new byte[0]); } catch (IOException e) { /* sudah putus */ } tutup(); throw new Ditolak(kode, t); }
            sisa.write(d); if ((b0 & 128) == 0) continue; String t = sisa.toString("UTF-8"); sisa.reset(); l.pesan(t); // Gemini mengirim tulisannya dalam bingkai biner, jadi keduanya dibaca sama
        }
    }
    boolean ditutup() { return ditutup; }
    void tutup() { if (ditutup) return; try { s.setSoTimeout(1500); bingkai(8, new byte[]{3, (byte) 232}); } catch (IOException e) { /* sudah putus */ } ditutup = true; try { s.close(); } catch (IOException e) { /* sudah putus */ } }
}
