// Sisi Android dari Rona: EGL, permukaan jendela melayang, dan jembatan ke Java. Semua fungsi di sini dipanggil dari satu benang gambar,
// kecuali jadwal() yang memakai mesin JavaScript-nya sendiri.
#include <jni.h>
#include <stdlib.h>
#include <string.h>
#include <stdio.h>
#include <time.h>
#include <sys/time.h>
#include <EGL/egl.h>
#include <EGL/eglext.h>
#include <GLES3/gl3.h>
#include <android/log.h>
#include <android/native_window_jni.h>
#include <android/asset_manager_jni.h>
#include "layar.h"

#define NJ 8
#define ADA(i) ((i) >= 0 && (i) < NJ)
static JavaVM *vm; static JNIEnv *E; static jobject panggung, amRef; static AAssetManager *am; static jmethodID mBuka, mTutup, mBunyi, mGetar, mKabari; static double zona = 0;
static EGLDisplay dpy = EGL_NO_DISPLAY; static EGLConfig cfg; static EGLContext ctx = EGL_NO_CONTEXT; static EGLSurface pb = EGL_NO_SURFACE; static int hilang = 0;
// st: 0 tertutup, 1 sedang dibuka, 2 siap, 3 sedang ditutup, 4 rusak
static struct { ANativeWindow *w; EGLSurface s; int st, x, y, ww, hh; } J[NJ];

void layar_catat(const char *s) { __android_log_print(ANDROID_LOG_INFO, "Rona", "%s", s); }
uint8_t *layar_aset(const char *nama, size_t *n) { AAsset *a = am ? AAssetManager_open(am, nama, AASSET_MODE_STREAMING) : NULL; if (!a) return NULL; size_t z = (size_t)AAsset_getLength64(a), k = 0; uint8_t *b = malloc(z + 1); while (b && k < z) { int r = AAsset_read(a, b + k, z - k); if (r <= 0) break; k += (size_t)r; } AAsset_close(a); if (!b || k < z) { free(b); return NULL; } b[z] = 0; *n = z; return b; }
double layar_nilai(int k) { return 0; }
double layar_jam(void) { struct timeval t; gettimeofday(&t, NULL); return t.tv_sec * 1000.0 + t.tv_usec / 1000 + zona; }
static void aman(void) { if ((*E)->ExceptionCheck(E)) { (*E)->ExceptionDescribe(E); (*E)->ExceptionClear(E); } }
void layar_bunyi(int n) { (*E)->CallVoidMethod(E, panggung, mBunyi, n); aman(); }
void layar_getar(int k) { (*E)->CallVoidMethod(E, panggung, mGetar, k); aman(); }
static jbyteArray kirim(JNIEnv *e, const char *s) { if (!s) return NULL; jsize n = (jsize)strlen(s); jbyteArray a = (*e)->NewByteArray(e, n); if (a) (*e)->SetByteArrayRegion(e, a, 0, n, (const jbyte*)s); return a; }
static char *terima(JNIEnv *e, jbyteArray a) { jsize n = a ? (*e)->GetArrayLength(e, a) : 0; char *s = malloc((size_t)n + 1); if (n) (*e)->GetByteArrayRegion(e, a, 0, n, (jbyte*)s); s[n] = 0; return s; }
void layar_kabari(const char *apa, const char *isi) { jbyteArray a = kirim(E, apa), b = kirim(E, isi); (*E)->CallVoidMethod(E, panggung, mKabari, a, b); aman(); (*E)->DeleteLocalRef(E, a); (*E)->DeleteLocalRef(E, b); }

// ------------------------------------------------------------------ jendela
static void kosongkan(int i) { if (J[i].s != EGL_NO_SURFACE) { eglMakeCurrent(dpy, pb, pb, ctx); eglDestroySurface(dpy, J[i].s); J[i].s = EGL_NO_SURFACE; } if (J[i].w) { ANativeWindow_release(J[i].w); J[i].w = NULL; } }
void layar_buka(int i, int x, int y, int w, int h, int sifat) { if (!ADA(i)) return; kosongkan(i); J[i].st = 1; J[i].x = x; J[i].y = y; J[i].ww = w; J[i].hh = h; (*E)->CallVoidMethod(E, panggung, mBuka, i, x, y, w, h); aman(); }
void layar_tutup(int i) { if (!ADA(i) || J[i].st == 0 || J[i].st == 3) return; kosongkan(i); J[i].st = 3; (*E)->CallVoidMethod(E, panggung, mTutup, i); aman(); }
int layar_siap(int i, int *r) { if (!ADA(i)) return 0; r[0] = J[i].x; r[1] = J[i].y; r[2] = J[i].ww; r[3] = J[i].hh; return J[i].st; }
int layar_mulai(int i) { if (!ADA(i) || J[i].st != 2 || J[i].s == EGL_NO_SURFACE) return 0; if (!eglMakeCurrent(dpy, J[i].s, J[i].s, ctx)) { EGLint g = eglGetError(); if (g == EGL_CONTEXT_LOST) hilang = 1; __android_log_print(ANDROID_LOG_WARN, "Rona", "jendela %d tidak bisa dipakai: %x", i, g); J[i].st = 4; eglMakeCurrent(dpy, pb, pb, ctx); return 0; } glBindFramebuffer(GL_FRAMEBUFFER, 0); return 1; }
void layar_selesai(int i) { if (!eglSwapBuffers(dpy, J[i].s)) { EGLint g = eglGetError(); if (g == EGL_CONTEXT_LOST) hilang = 1; __android_log_print(ANDROID_LOG_WARN, "Rona", "jendela %d gagal dikirim: %x", i, g); J[i].st = 4; eglMakeCurrent(dpy, pb, pb, ctx); } }
static void lengkapi(int i) { if (!J[i].w || J[i].s != EGL_NO_SURFACE) return; EGLint f = 0; eglGetConfigAttrib(dpy, cfg, EGL_NATIVE_VISUAL_ID, &f); ANativeWindow_setBuffersGeometry(J[i].w, 0, 0, f); J[i].s = eglCreateWindowSurface(dpy, cfg, J[i].w, NULL); if (J[i].s == EGL_NO_SURFACE) { __android_log_print(ANDROID_LOG_WARN, "Rona", "permukaan %d gagal: %x", i, eglGetError()); J[i].st = 4; return; } if (eglMakeCurrent(dpy, J[i].s, J[i].s, ctx)) eglSwapInterval(dpy, 0); eglMakeCurrent(dpy, pb, pb, ctx); J[i].st = 2; }

// ------------------------------------------------------------------ EGL
static int nyalakan(void) {
  if (dpy == EGL_NO_DISPLAY) { dpy = eglGetDisplay(EGL_DEFAULT_DISPLAY); if (dpy == EGL_NO_DISPLAY || !eglInitialize(dpy, NULL, NULL)) { snprintf(inti_galat, sizeof inti_galat, "EGL tidak bisa dimulai (%x)", eglGetError()); dpy = EGL_NO_DISPLAY; return 0; } }
  const EGLint a[] = {EGL_SURFACE_TYPE, EGL_WINDOW_BIT | EGL_PBUFFER_BIT, EGL_RENDERABLE_TYPE, EGL_OPENGL_ES3_BIT_KHR, EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_ALPHA_SIZE, 8, EGL_DEPTH_SIZE, 0, EGL_STENCIL_SIZE, 0, EGL_SAMPLES, 0, EGL_NONE}; EGLConfig c[32]; EGLint n = 0, k = -1; if (!eglChooseConfig(dpy, a, c, 32, &n) || n < 1) { snprintf(inti_galat, sizeof inti_galat, "tidak ada OpenGL ES 3 (%x)", eglGetError()); return 0; }
  for (int i = 0; i < n && k < 0; i++) { EGLint r, g, b, l; eglGetConfigAttrib(dpy, c[i], EGL_RED_SIZE, &r); eglGetConfigAttrib(dpy, c[i], EGL_GREEN_SIZE, &g); eglGetConfigAttrib(dpy, c[i], EGL_BLUE_SIZE, &b); eglGetConfigAttrib(dpy, c[i], EGL_ALPHA_SIZE, &l); if (r == 8 && g == 8 && b == 8 && l == 8) k = i; } cfg = c[k < 0 ? 0 : k];
  const EGLint q[] = {EGL_CONTEXT_CLIENT_VERSION, 3, EGL_NONE}, p[] = {EGL_WIDTH, 1, EGL_HEIGHT, 1, EGL_NONE}; ctx = eglCreateContext(dpy, cfg, EGL_NO_CONTEXT, q); if (ctx == EGL_NO_CONTEXT) { snprintf(inti_galat, sizeof inti_galat, "konteks OpenGL ES 3 ditolak (%x)", eglGetError()); return 0; }
  pb = eglCreatePbufferSurface(dpy, cfg, p); if (!eglMakeCurrent(dpy, pb, pb, ctx)) { snprintf(inti_galat, sizeof inti_galat, "konteks tidak bisa dipakai (%x)", eglGetError()); return 0; } hilang = 0; return 1; }
static void padamkan(void) { if (dpy == EGL_NO_DISPLAY) return; for (int i = 0; i < NJ; i++) if (J[i].s != EGL_NO_SURFACE) { eglMakeCurrent(dpy, pb, pb, ctx); eglDestroySurface(dpy, J[i].s); J[i].s = EGL_NO_SURFACE; } eglMakeCurrent(dpy, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT); if (pb != EGL_NO_SURFACE) eglDestroySurface(dpy, pb); if (ctx != EGL_NO_CONTEXT) eglDestroyContext(dpy, ctx); pb = EGL_NO_SURFACE; ctx = EGL_NO_CONTEXT; }

// ------------------------------------------------------------------ dipanggil dari Java
#define JF(t, n) JNIEXPORT t JNICALL Java_io_github_bimohadi_rona_Inti_##n
JNIEXPORT jint JNI_OnLoad(JavaVM *v, void *r) { vm = v; for (int i = 0; i < NJ; i++) J[i].s = EGL_NO_SURFACE; return JNI_VERSION_1_6; }
JF(void, siapkan)(JNIEnv *e, jclass k, jobject a) { if (amRef) return; amRef = (*e)->NewGlobalRef(e, a); am = AAssetManager_fromJava(e, amRef); }
JF(void, zona)(JNIEnv *e, jclass k, jdouble ms) { zona = ms; }
JF(jboolean, mulai)(JNIEnv *e, jclass k, jobject p, jbyteArray atur) {
  E = e; if (panggung) (*e)->DeleteGlobalRef(e, panggung); panggung = (*e)->NewGlobalRef(e, p); jclass c = (*e)->GetObjectClass(e, p); mBuka = (*e)->GetMethodID(e, c, "buka", "(IIIII)V"); mTutup = (*e)->GetMethodID(e, c, "tutup", "(I)V"); mBunyi = (*e)->GetMethodID(e, c, "bunyi", "(I)V"); mGetar = (*e)->GetMethodID(e, c, "getar", "(I)V"); mKabari = (*e)->GetMethodID(e, c, "kabari", "([B[B)V"); if (!mBuka || !mTutup || !mBunyi || !mGetar || !mKabari) { aman(); return JNI_FALSE; }
  if (!nyalakan()) { layar_catat(inti_galat); padamkan(); return JNI_FALSE; } if (!inti_mulai()) { layar_catat(inti_galat); padamkan(); return JNI_FALSE; } char *s = terima(e, atur), *o = inti_teks("mulai", s); free(s); int ok = o && !strcmp(o, "ok"); free(o); if (!ok) { layar_catat(inti_galat); inti_henti(); padamkan(); return JNI_FALSE; } return JNI_TRUE; }
JF(void, henti)(JNIEnv *e, jclass k) { E = e; for (int i = 0; i < NJ; i++) { if (dpy != EGL_NO_DISPLAY && ctx != EGL_NO_CONTEXT) kosongkan(i); J[i].st = 0; } inti_henti(); padamkan(); }
// satu gambar. Hasil: seberapa sering perlu digambar (0..3), -1 kalau harus dimulai ulang
JF(jint, bingkai)(JNIEnv *e, jclass k, jdouble dt, jdouble cpu, jdouble nyata, jdouble langkah) {
  E = e; if (hilang) { layar_catat("konteks gambar hilang, dipasang lagi"); padamkan(); if (!nyalakan()) return -1; for (int i = 0; i < NJ; i++) if (J[i].w) { J[i].st = 1; lengkapi(i); } inti_gl_baru(); }
  double a[4] = {dt, cpu, nyata, langkah}, r = inti_angka("frame", 4, a); return inti_rusak() ? -1 : (jint)r; }
JF(jdouble, angka)(JNIEnv *e, jclass k, jstring fn, jdoubleArray v) { E = e; double a[8] = {0}; jsize n = v ? (*e)->GetArrayLength(e, v) : 0; if (n > 8) n = 8; if (n) (*e)->GetDoubleArrayRegion(e, v, 0, n, a); const char *f = (*e)->GetStringUTFChars(e, fn, NULL); double r = inti_angka(f, n, a); (*e)->ReleaseStringUTFChars(e, fn, f); return r; }
JF(jbyteArray, teks)(JNIEnv *e, jclass k, jstring fn, jbyteArray v) { E = e; char *s = terima(e, v); const char *f = (*e)->GetStringUTFChars(e, fn, NULL); char *o = inti_teks(f, s); (*e)->ReleaseStringUTFChars(e, fn, f); free(s); jbyteArray r = kirim(e, o); free(o); return r; }
JF(jbyteArray, jadwal)(JNIEnv *e, jclass k, jbyteArray v) { char *s = terima(e, v), *o = inti_jadwal(s); free(s); jbyteArray r = kirim(e, o); free(o); return r; }
JF(void, jendelaAda)(JNIEnv *e, jclass k, jint i, jobject s, jint x, jint y, jint w, jint h) { E = e; if (!ADA(i) || J[i].st != 1 || ctx == EGL_NO_CONTEXT) return; kosongkan(i); J[i].w = ANativeWindow_fromSurface(e, s); J[i].x = x; J[i].y = y; J[i].ww = w; J[i].hh = h; if (!J[i].w) { J[i].st = 4; return; } lengkapi(i); }
JF(void, jendelaHilang)(JNIEnv *e, jclass k, jint i) { E = e; if (!ADA(i)) return; if (ctx != EGL_NO_CONTEXT) kosongkan(i); if (J[i].st == 1 || J[i].st == 2) J[i].st = 4; }
JF(void, jendelaBebas)(JNIEnv *e, jclass k, jint i) { if (ADA(i) && J[i].st == 3) J[i].st = 0; }
JF(jbyteArray, galat)(JNIEnv *e, jclass k) { return kirim(e, inti_galat); }
JF(jint, pulih)(JNIEnv *e, jclass k) { return inti_pulih; }
JF(jbyteArray, grafis)(JNIEnv *e, jclass k) { char b[400]; snprintf(b, sizeof b, "%s\n%s", ctx != EGL_NO_CONTEXT ? (const char*)glGetString(GL_RENDERER) : "?", ctx != EGL_NO_CONTEXT ? (const char*)glGetString(GL_VERSION) : "?"); return kirim(e, b); }
