# Shimeji Desktop: Rona

Teman desktop 3D untuk Windows dan web. Rona pakai jas lab, ditemani husky kecil, kucing putih, dan boneka benang, dan bisa mengingatkan kegiatan penting dengan papan kayu. Di hari spesial, mereka berempat ganti kostum.

![Rona menancapkan papan kayu berisi pengingat, husky duduk di bawahnya](gambar/pengingat.jpg)

## Coba

- **Web:** [bimo-hadi.github.io/Shimeji-Desktop](https://bimo-hadi.github.io/Shimeji-Desktop/)
- **Windows 10 dan 11:** unduh [Rona-untuk-Windows.zip](unduh/Rona-untuk-Windows.zip), klik kanan, pilih **Extract All**, lalu buka `Rona.exe`. Kalau muncul "Windows protected your PC", klik **More info**, lalu **Run anyway**. Pesan itu muncul karena programnya belum punya tanda tangan digital.

## Menambah pengingat

1. Buka halaman webnya, isi kegiatan, tanggal, dan jam.
2. Tekan **Simpan ke GitHub**, lalu tekan **Create** di tab GitHub yang terbuka.

Rona menancapkan papannya sehari sebelumnya dan tepat pada jamnya, di web maupun di Windows. Klik papannya kalau sudah dibaca. Kalau kegiatannya sudah selesai, tutup issue-nya (**Close issue**). Pengingat baru terbaca paling lama empat menit setelah disimpan.

Bisa juga langsung dari **Issues → New issue → Pengingat baru**, termasuk lewat aplikasi GitHub di HP. Tanggal boleh ditulis `2026-12-28`, `28/12/2026`, atau `28 Desember 2026`. Jam boleh `09.00` atau `9:00`. Pengulangan: tiap hari, tiap minggu, atau tiap bulan.

Hanya issue dari pemilik repo yang dibaca Rona. Repo ini publik, jadi isi pengingat bisa dilihat orang lain.

## Yang bisa dilakukan

- 1.000.000.000 gerakan acak masing-masing untuk Rona, husky, kucing, dan boneka. Itu racikan dari pose, irama badan, gerak kepala, ekspresi, dan alat lab, dan tiap nomor racikannya berbeda.
- 70 mimik wajah dan 17 joget viral.
- Rambut, jas, dan ekornya bergerak dengan fisika, dan tersibak saat kursor lewat.
- Menjelajah seluruh layar: memanjat tepi layar, berjalan terbalik di atas, melompat antar jendela, bersembunyi di belakang jendela, salto.
- Main bareng husky: elus, salaman, tos, lempar bola, melolong, dansa, kejar-kejaran.
- Kucing putihnya menjilat bulu, menguleni, main benang wol, masuk ke kotak kardus, dan naik ke kepala Rona. Usap badannya supaya dia mendengkur.
- Bolanya bisa kamu lempar sendiri dengan kursor. Rona, husky, kucing, dan bonekanya bisa ditarik.
- Ukuran dari 16 px sampai setinggi layar. Bahasa Indonesia dan Inggris.

| | |
|---|---|
| ![Rona memeluk husky](gambar/peluk.jpg) | ![Rona berjalan terbalik di tepi atas layar](gambar/atap.jpg) |

## Kostum hari spesial

![Sepuluh kostum hari spesial](gambar/kostum.jpg)

Kostumnya berganti sendiri menurut tanggal, atau bisa kamu pilih sendiri.

| Kostum | Dipakai |
|---|---|
| Natal | 24 sampai 26 Desember |
| Tahun Baru | 31 Desember sampai 2 Januari |
| Imlek | sehari sebelum sampai dua hari sesudahnya |
| Valentine | 13 dan 14 Februari |
| Lebaran | sehari sebelum sampai tiga hari sesudah 1 Syawal. Tanggalnya dihitung, jadi bisa berbeda sehari dari yang resmi |
| Hari Kartini | 21 April |
| 17 Agustus | 14 sampai 18 Agustus |
| Hari Batik | 2 Oktober |
| Halloween | 30 dan 31 Oktober |
| Ulang tahunmu | di harinya, sesudah tanggalnya kamu isi |

## Nama, ulang tahun, dan banyaknya gerakan

- **Di web:** buka **Kostum, gerakan, dan nama** di panel Kontrol. Pilihannya disimpan di peramban itu saja.
- **Di Windows:** klik kanan Rona, lalu **Ganti nama dan ulang tahun**. Yang terbuka adalah `Pengaturan Rona.txt`, di sebelah `Rona.exe`. Isi, simpan, dan Rona membacanya sendiri dalam beberapa detik.

Gerakannya bisa **bebas**, **sedang**, atau **hemat**. Di pilihan sedang dan hemat, mereka bergerak sebentar lalu istirahat, dan gambarnya lebih jarang dihitung. Di Windows, bawaannya otomatis: bebas waktu dicas, sedang waktu memakai baterai, dan hemat waktu baterainya tinggal 20%.

## Yang tidak dilakukan

Versi Windows tidak memasang apa pun, tidak menyimpan berkas, tidak menulis registry, dan tidak mengubah wallpaper, ikon, atau jendela. `Pengaturan Rona.txt` hanya dibaca, tidak pernah diubah. Internet hanya dipakai untuk membaca daftar issue di repo ini.

Mau Rona muncul setiap laptop menyala? Tekan `Win + R`, ketik `shell:startup`, lalu taruh pintasan `Rona.exe` di folder yang terbuka.

## Isi repo

| Folder | Isi |
|---|---|
| `index.html`, `js/` | Halaman web dan seluruh otak, gerakan, model 3D, serta pengingat |
| `windows/` | Jendela bening untuk Windows, ditulis dalam C |
| `unduh/` | Program Windows siap pakai |
| `lisensi/` | Lisensi font dan pustaka yang dipakai |
| `RIWAYAT.md` | Apa yang baru di tiap versi |

Model 3D dibuat langsung dari kode, tanpa berkas model dari luar.

<details>
<summary>Membangun ulang versi Windows</summary>

Perlu Node.js dan Python. Di Linux, macOS, atau WSL:

```sh
pip install ziglang
cd windows
git clone --depth 1 --branch v1.3.3 https://github.com/sammycage/plutovg third/plutovg
git clone --depth 1 --branch v0.18.0 https://github.com/quickjs-ng/quickjs third/quickjs
./build.sh "" Rona.exe
```

Untuk mencoba halaman webnya di komputer sendiri: `python3 -m http.server`, lalu buka `http://localhost:8000/?ingat=1`.

</details>

## In English

Rona is a 3D desktop companion for Windows and the web. She wears a lab coat, plays with a small husky, a white cat, and a string puppet, explores the whole screen, changes outfits on special days, and plants a wooden sign when something important is due. Reminders are GitHub issues in this repo: add one from the web page, close it when it is done. The Windows version installs nothing, saves nothing, and only goes online to read those issues. Right-click Rona and pick **Bahasa / Language** for English.
