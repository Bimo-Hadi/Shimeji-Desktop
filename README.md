# Shimeji Desktop: Rona

Teman desktop 3D untuk Windows dan web. Rona pakai jas lab, ditemani husky kecil dan boneka benang, dan bisa mengingatkan kegiatan penting dengan papan kayu.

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

- 10.000 gerakan acak untuk Rona dan 10.000 untuk husky, 70 mimik wajah, 17 joget viral.
- Rambut, jas, dan ekornya bergerak dengan fisika, dan tersibak saat kursor lewat.
- Menjelajah seluruh layar: memanjat tepi layar, berjalan terbalik di atas, melompat antar jendela, bersembunyi di belakang jendela, salto.
- Main bareng husky: elus, salaman, tos, lempar bola, melolong, dansa, kejar-kejaran.
- Bolanya bisa kamu lempar sendiri dengan kursor. Rona, husky, dan bonekanya bisa ditarik.
- Ukuran dari 16 px sampai setinggi layar. Bahasa Indonesia dan Inggris.

| | |
|---|---|
| ![Rona memeluk husky](gambar/peluk.jpg) | ![Rona berjalan terbalik di tepi atas layar](gambar/atap.jpg) |

## Yang tidak dilakukan

Versi Windows tidak memasang apa pun, tidak menyimpan berkas, tidak menulis registry, dan tidak mengubah wallpaper, ikon, atau jendela. Internet hanya dipakai untuk membaca daftar issue di repo ini.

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

Rona is a 3D desktop companion for Windows and the web. She wears a lab coat, plays with a small husky and a string puppet, explores the whole screen, and plants a wooden sign when something important is due. Reminders are GitHub issues in this repo: add one from the web page, close it when it is done. The Windows version installs nothing, saves nothing, and only goes online to read those issues. Right-click Rona and pick **Bahasa / Language** for English.
