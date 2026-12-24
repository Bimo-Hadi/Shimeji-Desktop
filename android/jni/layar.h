// Yang diminta inti Rona dari perangkatnya. Di Android disediakan android.c, di komputer penguji disediakan uji/uji.c.
#pragma once
#include <stddef.h>
#include <stdint.h>

// ---- disediakan perangkat
void layar_buka(int i, int x, int y, int w, int h, int sifat); // minta jendela nomor i di letak itu; tidak menunggu. sifat bit 0 = bisa disentuh
void layar_tutup(int i);
int layar_siap(int i, int *r);   // 0 = tertutup, 1 = sedang dibuka, 2 = siap digambari; r = letak yang sebenarnya {x, y, lebar, tinggi}
int layar_mulai(int i);          // gambar berikutnya masuk ke jendela i
void layar_selesai(int i);       // kirim gambarnya ke layar
double layar_nilai(int k);       // angka dari perangkat: ukuran layar, kepadatan, dan pilihan pengguna
double layar_jam(void);          // jam dinding dalam milidetik, dihitung seolah UTC
void layar_bunyi(int n); void layar_getar(int k);
void layar_kabari(const char *apa, const char *isi); // kabar dari Rona untuk aplikasinya
void layar_catat(const char *s);
uint8_t *layar_aset(const char *nama, size_t *n);    // isi berkas, dibebaskan dengan free

// ---- disediakan inti.c
extern char inti_galat[1200]; extern int inti_pulih;
double inti_jam(void);
int inti_mulai(void); void inti_henti(void); void inti_gl_baru(void); int inti_rusak(void);
double inti_angka(const char *fn, int n, const double *a);
char *inti_teks(const char *fn, const char *s);
char *inti_jadwal(const char *perintah);
int inti_eval(const char *s);
