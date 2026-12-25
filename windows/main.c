// Rona, teman desktop. Aplikasi Windows kecil: menggambar model 3D ke jendela bening di atas desktop.
// Program ini hanya MEMBACA posisi kursor dan jendela. Ia tidak menulis berkas dan tidak menyentuh registry.
// Internet hanya dipakai untuk satu hal: membaca daftar pengingat dari GitHub (alamatnya ada di bagian "pengingat"). Tidak ada yang dikirim.
#define WIN32_LEAN_AND_MEAN
#define UNICODE
#define _UNICODE
#define _WIN32_WINNT 0x0A00
#include <windows.h>
#include <windowsx.h>
#include <shellapi.h>
#include <winhttp.h>
#include <mmsystem.h>
#include <signal.h>
#include <psapi.h>
#include <stdint.h>
#include <stdio.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <GL/gl.h>
#include "quickjs.h"
#include "plutovg.h"

static const unsigned char MESH[] = {
#embed "mesh.bin"
};
// hiasan kostum hari spesial, satu berkas untuk tiap kostum
static const unsigned char KOS_natal[] = {
#embed "kos-natal.bin"
};
static const unsigned char KOS_tahunbaru[] = {
#embed "kos-tahunbaru.bin"
};
static const unsigned char KOS_imlek[] = {
#embed "kos-imlek.bin"
};
static const unsigned char KOS_valentine[] = {
#embed "kos-valentine.bin"
};
static const unsigned char KOS_lebaran[] = {
#embed "kos-lebaran.bin"
};
static const unsigned char KOS_kartini[] = {
#embed "kos-kartini.bin"
};
static const unsigned char KOS_merdeka[] = {
#embed "kos-merdeka.bin"
};
static const unsigned char KOS_batik[] = {
#embed "kos-batik.bin"
};
static const unsigned char KOS_halloween[] = {
#embed "kos-halloween.bin"
};
static const unsigned char KOS_ultah[] = {
#embed "kos-ultah.bin"
};
static const struct { const char *n; const unsigned char *p; size_t z; } KOS[] = { {"natal", KOS_natal, sizeof KOS_natal}, {"tahunbaru", KOS_tahunbaru, sizeof KOS_tahunbaru}, {"imlek", KOS_imlek, sizeof KOS_imlek}, {"valentine", KOS_valentine, sizeof KOS_valentine}, {"lebaran", KOS_lebaran, sizeof KOS_lebaran}, {"kartini", KOS_kartini, sizeof KOS_kartini}, {"merdeka", KOS_merdeka, sizeof KOS_merdeka}, {"batik", KOS_batik, sizeof KOS_batik}, {"halloween", KOS_halloween, sizeof KOS_halloween}, {"ultah", KOS_ultah, sizeof KOS_ultah} };
static const char MESHJ[] = {
#embed "mesh.json"
, 0 };
static const char APPJS[] = {
#embed "app.js"
, 0 };
static const unsigned char FONT[] = {
#embed "font.ttf"
};

#ifdef CATAT
#define LOG(...) do { fprintf(stderr, __VA_ARGS__); fflush(stderr); } while (0)
#else
#define LOG(...) do { } while (0)
#endif

// ------------------------------------------------------------------ OpenGL
typedef char GLchar; typedef ptrdiff_t GLsizeiptr;
#define GLFN(X) \
 X(void, ActiveTexture, (GLenum)) X(void, GenFramebuffers, (GLsizei, GLuint*)) X(void, DeleteFramebuffers, (GLsizei, const GLuint*)) X(void, BindFramebuffer, (GLenum, GLuint)) X(void, FramebufferTexture2D, (GLenum, GLenum, GLenum, GLuint, GLint)) \
 X(void, DeleteVertexArrays, (GLsizei, const GLuint*)) X(void, DeleteBuffers, (GLsizei, const GLuint*)) X(void, GetVertexAttribiv, (GLuint, GLenum, GLint*)) X(GLenum, CheckFramebufferStatus, (GLenum)) X(void, GenRenderbuffers, (GLsizei, GLuint*)) X(void, DeleteRenderbuffers, (GLsizei, const GLuint*)) X(void, BindRenderbuffer, (GLenum, GLuint)) X(void, RenderbufferStorageMultisample, (GLenum, GLsizei, GLenum, GLsizei, GLsizei)) X(void, FramebufferRenderbuffer, (GLenum, GLenum, GLenum, GLuint)) \
 X(void, BlitFramebuffer, (GLint, GLint, GLint, GLint, GLint, GLint, GLint, GLint, GLbitfield, GLenum)) X(GLuint, CreateShader, (GLenum)) X(void, ShaderSource, (GLuint, GLsizei, const GLchar* const*, const GLint*)) X(void, CompileShader, (GLuint)) X(void, GetShaderiv, (GLuint, GLenum, GLint*)) X(void, GetShaderInfoLog, (GLuint, GLsizei, GLsizei*, GLchar*)) \
 X(GLuint, CreateProgram, (void)) X(void, AttachShader, (GLuint, GLuint)) X(void, LinkProgram, (GLuint)) X(void, GetProgramiv, (GLuint, GLenum, GLint*)) X(void, GetProgramInfoLog, (GLuint, GLsizei, GLsizei*, GLchar*)) X(void, UseProgram, (GLuint)) X(GLint, GetUniformLocation, (GLuint, const GLchar*)) \
 X(void, GenVertexArrays, (GLsizei, GLuint*)) X(void, BindVertexArray, (GLuint)) X(void, GenBuffers, (GLsizei, GLuint*)) X(void, BindBuffer, (GLenum, GLuint)) X(void, BufferData, (GLenum, GLsizeiptr, const void*, GLenum)) X(void, EnableVertexAttribArray, (GLuint)) X(void, VertexAttribPointer, (GLuint, GLint, GLenum, GLboolean, GLsizei, const void*)) \
 X(void, GenerateMipmap, (GLenum)) X(void, UniformMatrix4fv, (GLint, GLsizei, GLboolean, const GLfloat*)) X(void, Uniform3fv, (GLint, GLsizei, const GLfloat*)) X(void, Uniform4fv, (GLint, GLsizei, const GLfloat*)) X(void, Uniform4iv, (GLint, GLsizei, const GLint*)) X(void, Uniform1f, (GLint, GLfloat)) X(void, Uniform1i, (GLint, GLint)) X(void, Uniform4f, (GLint, GLfloat, GLfloat, GLfloat, GLfloat)) \
 X(void, GetBufferSubData, (GLenum, ptrdiff_t, GLsizeiptr, void*)) X(void, GenQueries, (GLsizei, GLuint*)) X(void, BeginQuery, (GLenum, GLuint)) X(void, EndQuery, (GLenum)) X(void, GetQueryObjectuiv, (GLuint, GLenum, GLuint*)) X(void, GetQueryObjectui64v, (GLuint, GLenum, uint64_t*))
#define X(r, n, a) static r (APIENTRY *gl##n) a;
GLFN(X)
#undef X
static int loadGL(void) {
  int ok = 1;
#define X(r, n, a) gl##n = (void*)wglGetProcAddress("gl" #n); if (!gl##n) { LOG("tidak ada gl" #n "\n"); ok = 0; }
  GLFN(X)
#undef X
  return ok;
}

static JSRuntime *rt; static JSContext *cx; static HINSTANCE hin; static HWND wCtl, wPet, wLay[3]; static HDC glDC; static double DPI = 1; static int argSize = 0, samples = 4; static double startT;
static RECT area = {0, 0, 1280, 720}; static int monB = 720; /* tepi bawah monitor, termasuk bilah tugas */ static struct { int id; int x0, x1, y; } plats[24]; static int nplat = 0; static int hidden = 0, userHide = 0, pressed = 0, menuOn = 0, ready = 0; static int petS;
// ketahanan: penghitung denyut, waktu batas untuk skrip, dan catatan terakhir supaya Rona bisa lanjut di tempat yang sama
static volatile LONG beat = 0; static double jsUntil = 0, gpuMs = 0; static int bornN = 0, bornX = -1, bornF = 0, keepX = -1, keepH = 0, keepF = 0, glLost = 0, battery = 0, away = 0;
static double qpc(void); static void relaunch(void); static void trouble(void);

// ------------------------------------------------------------------ alat bantu JS
#define FN(name) static JSValue name(JSContext *c, JSValueConst self, int argc, JSValueConst *v)
static double num(JSValueConst v) { double d = 0; int t = JS_VALUE_GET_TAG(v); if (t == JS_TAG_INT) return JS_VALUE_GET_INT(v); if (JS_TAG_IS_FLOAT64(t)) return JS_VALUE_GET_FLOAT64(v); JS_ToFloat64(cx, &d, v); return d; }
#define F(i) ((float)num(v[i]))
#define I(i) ((int)num(v[i]))
static void *ta(JSValueConst v, size_t *bytes) { size_t off = 0, len = 0, bpe = 0, sz = 0; JSValue b = JS_GetTypedArrayBuffer(cx, v, &off, &len, &bpe); if (JS_IsException(b)) { JS_FreeValue(cx, JS_GetException(cx)); return NULL; } uint8_t *p = JS_GetArrayBuffer(cx, &sz, b); JS_FreeValue(cx, b); if (bytes) *bytes = len; return p ? p + off : NULL; }
static int floats(JSValueConst v, float *o, int n) { for (int i = 0; i < n; i++) { JSValue e = JS_GetPropertyUint32(cx, v, i); o[i] = (float)num(e); JS_FreeValue(cx, e); } return n; }
static void report(const char *where) { JSValue e = JS_GetException(cx); const char *m = JS_ToCString(cx, e); JSValue st = JS_GetPropertyStr(cx, e, "stack"); const char *t = JS_ToCString(cx, st); LOG("GALAT JS di %s: %s\n%s\n", where, m ? m : "?", t ? t : ""); if (m) JS_FreeCString(cx, m); if (t) JS_FreeCString(cx, t); JS_FreeValue(cx, st); JS_FreeValue(cx, e); if (JS_HasException(cx)) JS_FreeValue(cx, JS_GetException(cx)); }

// Nomor pengaturan dari kartu grafis dimulai dari 0, dan di JavaScript 0 dianggap "tidak ada". Digeser satu supaya tidak ada yang terlewat.
#ifndef GESER
#define VERSI 61 // versi 6.1. Naikkan setiap kali Rona.exe dibagikan ulang, supaya yang lama digantikan
#define GESER 1
#endif
// ------------------------------------------------------------------ pengikat GL (bagian WebGL2 yang dipakai)
FN(g_createTexture) { GLuint t; glGenTextures(1, &t); return JS_NewInt32(c, t); }
FN(g_bindTexture) { glBindTexture(I(0), JS_IsNull(v[1]) ? 0 : I(1)); return JS_UNDEFINED; }
FN(g_texImage2D) { glTexImage2D(I(0), I(1), I(2), I(3), I(4), I(5), I(6), I(7), NULL); return JS_UNDEFINED; }
FN(g_texSubImage2D) { glTexSubImage2D(I(0), I(1), I(2), I(3), I(4), I(5), I(6), I(7), ta(v[8], NULL)); return JS_UNDEFINED; }
FN(g_texParameteri) { glTexParameteri(I(0), I(1), I(2)); return JS_UNDEFINED; }
FN(g_createFramebuffer) { GLuint t; glGenFramebuffers(1, &t); return JS_NewInt32(c, t); }
FN(g_bindFramebuffer) { glBindFramebuffer(I(0), JS_IsNull(v[1]) || JS_IsUndefined(v[1]) ? 0 : I(1)); return JS_UNDEFINED; }
FN(g_framebufferTexture2D) { glFramebufferTexture2D(I(0), I(1), I(2), I(3), I(4)); if (I(1) == 0x8D00) { glDrawBuffer(GL_NONE); glReadBuffer(GL_NONE); } return JS_UNDEFINED; }
FN(g_createShader) { return JS_NewInt32(c, glCreateShader(I(0))); }
FN(g_shaderSource) { size_t n; const char *s = JS_ToCStringLen(c, &n, v[1]); char *o = malloc(n + 64), *q = o; q += sprintf(q, "#version 330 core\n"); const char *p = s; while (*p) { const char *e = strchr(p, '\n'); size_t l = e ? (size_t)(e - p + 1) : strlen(p); if (strncmp(p, "#version", 8) && strncmp(p, "precision ", 10)) { memcpy(q, p, l); q += l; } p += l; } *q = 0; const GLchar *src = o; glShaderSource(I(0), 1, &src, NULL); free(o); JS_FreeCString(c, s); return JS_UNDEFINED; }
FN(g_compileShader) { glCompileShader(I(0));
#ifdef CATAT
  { char b[1600] = ""; GLsizei n = 0; glGetShaderInfoLog(I(0), sizeof b - 1, &n, b); if (n > 1) LOG("catatan kode gambar: %s\n", b); }
#endif
  return JS_UNDEFINED; }
FN(g_getShaderParameter) { GLint r = 0; glGetShaderiv(I(0), I(1), &r); return JS_NewBool(c, r); }
FN(g_getShaderInfoLog) { char b[2000] = ""; glGetShaderInfoLog(I(0), sizeof b, NULL, b); return JS_NewString(c, b); }
FN(g_createProgram) { return JS_NewInt32(c, glCreateProgram()); }
FN(g_attachShader) { glAttachShader(I(0), I(1)); return JS_UNDEFINED; }
FN(g_linkProgram) { glLinkProgram(I(0)); return JS_UNDEFINED; }
FN(g_getProgramParameter) { GLint r = 0; glGetProgramiv(I(0), I(1), &r); return JS_NewBool(c, r); }
FN(g_getProgramInfoLog) { char b[2000] = ""; glGetProgramInfoLog(I(0), sizeof b, NULL, b); return JS_NewString(c, b); }
static GLuint curProg;
#ifdef CATAT
static int swapOn = 0; static GLint b0of[1024];
static GLint tukar(GLuint p, GLint l) { if (!swapOn || p >= 1024 || l < 0) return l; if (swapOn == 1) { if (!b0of[p]) b0of[p] = glGetUniformLocation(p, "uB0") + 2; GLint b = b0of[p] - 2; return b > 0 ? (l == b ? 0 : l == 0 ? b : l) : l; } if (swapOn == 2) return 200 - l; return l; }
static GLint keluar(GLuint p, GLint l) { return swapOn == 3 ? l * 37 + 1000 : tukar(p, l); }
static GLint masuk(GLuint p, GLint l) { return swapOn == 3 ? (l - 1000) / 37 : tukar(p, l); }
#else
#define keluar(p, l) (l)
#define masuk(p, l) (l)
#endif
FN(g_useProgram) { curProg = I(0); glUseProgram(curProg); return JS_UNDEFINED; }
FN(g_getUniformLocation) { const char *s = JS_ToCString(c, v[1]); GLint l = glGetUniformLocation(I(0), s); JS_FreeCString(c, s); if (l >= 0) l = keluar(I(0), l); return l < 0 ? JS_NULL : JS_NewInt32(c, l + GESER); }
#define LOC masuk(curProg, I(0) - GESER)
FN(g_createVertexArray) { GLuint t; glGenVertexArrays(1, &t); return JS_NewInt32(c, t); }
FN(g_bindVertexArray) { glBindVertexArray(JS_IsNull(v[0]) ? 0 : I(0)); return JS_UNDEFINED; }
FN(g_createBuffer) { GLuint t; glGenBuffers(1, &t); return JS_NewInt32(c, t); }
FN(g_bindBuffer) { glBindBuffer(I(0), I(1)); return JS_UNDEFINED; }
FN(g_bufferData) { size_t n = 0; void *p = ta(v[1], &n); glBufferData(I(0), n, p, I(2)); return JS_UNDEFINED; }
FN(g_enableVertexAttribArray) { glEnableVertexAttribArray(I(0)); return JS_UNDEFINED; }
FN(g_vertexAttribPointer) { glVertexAttribPointer(I(0), I(1), I(2), JS_ToBool(c, v[3]), I(4), (void*)(intptr_t)I(5)); return JS_UNDEFINED; }
FN(g_activeTexture) { glActiveTexture(I(0)); return JS_UNDEFINED; }
FN(g_uniformMatrix4fv) { if (JS_IsUndefined(v[0]) || JS_IsNull(v[0])) return JS_UNDEFINED; float m[16]; floats(v[2], m, 16); glUniformMatrix4fv(LOC, 1, 0, m); return JS_UNDEFINED; }
FN(g_uniform3fv) { if (JS_IsUndefined(v[0]) || JS_IsNull(v[0])) return JS_UNDEFINED; float m[3]; floats(v[1], m, 3); glUniform3fv(LOC, 1, m); return JS_UNDEFINED; }
FN(g_uniform4fv) { if (JS_IsUndefined(v[0]) || JS_IsNull(v[0])) return JS_UNDEFINED; float m[4]; floats(v[1], m, 4); glUniform4fv(LOC, 1, m); return JS_UNDEFINED; }
FN(g_uniform4iv) { if (JS_IsUndefined(v[0]) || JS_IsNull(v[0])) return JS_UNDEFINED; float m[4]; floats(v[1], m, 4); GLint k[4] = {(int)m[0], (int)m[1], (int)m[2], (int)m[3]}; glUniform4iv(LOC, 1, k); return JS_UNDEFINED; }
FN(g_uniform1f) { if (JS_IsUndefined(v[0]) || JS_IsNull(v[0])) return JS_UNDEFINED; glUniform1f(LOC, F(1)); return JS_UNDEFINED; }
FN(g_uniform1i) { if (JS_IsUndefined(v[0]) || JS_IsNull(v[0])) return JS_UNDEFINED; glUniform1i(LOC, I(1)); return JS_UNDEFINED; }
FN(g_uniform4f) { if (!JS_IsUndefined(v[0])) glUniform4f(LOC, F(1), F(2), F(3), F(4)); return JS_UNDEFINED; }
#ifdef CATAT
static int nolGL = 0, potret = 0, gambarN = 0, tepiMode = 0;
#endif
FN(g_drawElements) {
#ifdef CATAT
  gambarN++; if (nolGL) return JS_UNDEFINED;
#endif
  glDrawElements(I(0), I(1), I(2), (void*)(intptr_t)I(3)); return JS_UNDEFINED; }
FN(g_enable) { glEnable(I(0)); return JS_UNDEFINED; }
FN(g_disable) { glDisable(I(0)); return JS_UNDEFINED; }
FN(g_depthMask) { glDepthMask(JS_ToBool(c, v[0])); return JS_UNDEFINED; }
FN(g_depthFunc) { glDepthFunc(I(0)); return JS_UNDEFINED; }
FN(g_viewport) { glViewport(I(0), I(1), I(2), I(3)); return JS_UNDEFINED; }
FN(g_scissor) { glScissor(I(0), I(1), I(2), I(3)); return JS_UNDEFINED; }
FN(g_clear) { glClear(I(0)); return JS_UNDEFINED; }
FN(g_clearColor) { glClearColor(F(0), F(1), F(2), F(3)); return JS_UNDEFINED; }
FN(g_colorMask) { glColorMask(JS_ToBool(c, v[0]), JS_ToBool(c, v[1]), JS_ToBool(c, v[2]), JS_ToBool(c, v[3])); return JS_UNDEFINED; }
FN(g_cullFace) { glCullFace(I(0)); return JS_UNDEFINED; }
FN(g_blendFunc) { glBlendFunc(I(0), I(1)); return JS_UNDEFINED; }
FN(g_pixelStorei) { return JS_UNDEFINED; }
FN(g_getError) { return JS_NewInt32(c, glGetError()); }
static const struct { const char *n; JSCFunction *f; int a; } GLF[] = {
#define E(n, a) { #n, g_##n, a }
  E(createTexture, 0), E(bindTexture, 2), E(texImage2D, 9), E(texSubImage2D, 9), E(texParameteri, 3), E(createFramebuffer, 0), E(bindFramebuffer, 2), E(framebufferTexture2D, 5), E(createShader, 1), E(shaderSource, 2), E(compileShader, 1), E(getShaderParameter, 2), E(getShaderInfoLog, 1), E(createProgram, 0), E(attachShader, 2), E(linkProgram, 1), E(getProgramParameter, 2), E(getProgramInfoLog, 1), E(useProgram, 1), E(getUniformLocation, 2), E(createVertexArray, 0), E(bindVertexArray, 1), E(createBuffer, 0), E(bindBuffer, 2), E(bufferData, 3), E(enableVertexAttribArray, 1), E(vertexAttribPointer, 6), E(activeTexture, 1), E(uniformMatrix4fv, 3), E(uniform3fv, 2), E(uniform4fv, 2), E(uniform4iv, 2), E(uniform1f, 2), E(uniform1i, 2), E(uniform4f, 5), E(drawElements, 4), E(enable, 1), E(disable, 1), E(depthMask, 1), E(depthFunc, 1), E(viewport, 4), E(scissor, 4), E(clear, 1), E(clearColor, 4), E(colorMask, 4), E(cullFace, 1), E(blendFunc, 2), E(pixelStorei, 2), E(getError, 0),
#undef E
};
static const struct { const char *n; int x; } GLC[] = { {"TEXTURE_2D", 0x0DE1}, {"RGBA32F", 0x8814}, {"RGBA", 0x1908}, {"FLOAT", 0x1406}, {"TEXTURE_MIN_FILTER", 0x2801}, {"TEXTURE_MAG_FILTER", 0x2800}, {"NEAREST", 0x2600}, {"LINEAR", 0x2601}, {"DEPTH_COMPONENT24", 0x81A6}, {"DEPTH_COMPONENT", 0x1902}, {"UNSIGNED_INT", 0x1405}, {"UNSIGNED_SHORT", 0x1403}, {"UNSIGNED_BYTE", 0x1401}, {"TEXTURE_WRAP_S", 0x2802}, {"TEXTURE_WRAP_T", 0x2803}, {"CLAMP_TO_EDGE", 0x812F}, {"TEXTURE_COMPARE_MODE", 0x884C}, {"COMPARE_REF_TO_TEXTURE", 0x884E}, {"TEXTURE_COMPARE_FUNC", 0x884D}, {"LEQUAL", 0x0203}, {"GREATER", 0x0204}, {"FRAMEBUFFER", 0x8D40}, {"DEPTH_ATTACHMENT", 0x8D00}, {"VERTEX_SHADER", 0x8B31}, {"FRAGMENT_SHADER", 0x8B30}, {"COMPILE_STATUS", 0x8B81}, {"LINK_STATUS", 0x8B82}, {"ARRAY_BUFFER", 0x8892}, {"ELEMENT_ARRAY_BUFFER", 0x8893}, {"STATIC_DRAW", 0x88E4}, {"TEXTURE0", 0x84C0}, {"TEXTURE1", 0x84C1}, {"TEXTURE2", 0x84C2}, {"TRIANGLES", 4}, {"DEPTH_TEST", 0x0B71}, {"BLEND", 0x0BE2}, {"SAMPLE_ALPHA_TO_COVERAGE", 0x809E}, {"CULL_FACE", 0x0B44}, {"SCISSOR_TEST", 0x0C11}, {"BACK", 0x0405}, {"FRONT", 0x0404}, {"ONE", 1}, {"ONE_MINUS_SRC_ALPHA", 0x0303}, {"COLOR_BUFFER_BIT", 0x4000}, {"DEPTH_BUFFER_BIT", 0x100}, {"LINEAR_MIPMAP_LINEAR", 0x2703}, {"UNPACK_PREMULTIPLY_ALPHA_WEBGL", 0x9241} };

// ------------------------------------------------------------------ bidang gambar jendela bening
typedef struct { HDC dc; HBITMAP bm; void *px; int w, h; } Dib; static Dib petD, layD[3];
// false = memori gambar tidak bisa disediakan; gambar lama tetap dipakai
static int dib(Dib *d, int w, int h, int bottomUp) { if (d->bm && d->w == w && d->h == h) return 1; if (w < 1 || h < 1) return 0; if (!d->dc) d->dc = CreateCompatibleDC(NULL); if (!d->dc) return 0; BITMAPINFO bi = {0}; bi.bmiHeader.biSize = sizeof bi.bmiHeader; bi.bmiHeader.biWidth = w; bi.bmiHeader.biHeight = bottomUp ? h : -h; bi.bmiHeader.biPlanes = 1; bi.bmiHeader.biBitCount = 32; void *p = NULL; HBITMAP b = CreateDIBSection(d->dc, &bi, DIB_RGB_COLORS, &p, NULL, 0); if (!b || !p) { if (b) DeleteObject(b); return 0; } SelectObject(d->dc, b); if (d->bm) DeleteObject(d->bm); d->bm = b; d->px = p; d->w = w; d->h = h; return 1; }
static void push(HWND w, Dib *d, int x, int y, const RECT *dirty) { POINT p = {x, y}, s = {0, 0}; SIZE z = {d->w, d->h}; BLENDFUNCTION f = {AC_SRC_OVER, 0, 255, AC_SRC_ALPHA}; UPDATELAYEREDWINDOWINFO u = {sizeof u}; u.pptDst = &p; u.psize = &z; u.hdcSrc = d->dc; u.pptSrc = &s; u.pblend = &f; u.dwFlags = ULW_ALPHA; u.prcDirty = dirty; if (!UpdateLayeredWindowIndirect(w, &u)) UpdateLayeredWindow(w, NULL, &p, &z, d->dc, &s, 0, &f, ULW_ALPHA); }
static GLuint msF, msC, msD, rsF, rsT, fnF, fnT, pbo[2], tq[4]; static int tgQ, tgB, tgM, tqN, tqR, faceFirst = 1; static size_t pboZ[2]; static struct { int on, x, y, rw, rh; } pq[2]; static int pqN;
static void glForget(void) { msF = msC = msD = rsF = rsT = fnF = fnT = 0; memset(pbo, 0, sizeof pbo); memset(tq, 0, sizeof tq); memset(pboZ, 0, sizeof pboZ); memset(pq, 0, sizeof pq); tgQ = tgB = tgM = tqN = tqR = 0; faceFirst = 1; }
static int tgH, tbH, ancX, ancY;
static GLenum targets(int w, int h, int bw, int bh, int ms) {
  glBindRenderbuffer(0x8D41, msC); glRenderbufferStorageMultisample(0x8D41, ms, 0x8058, w, h); glBindRenderbuffer(0x8D41, msD); glRenderbufferStorageMultisample(0x8D41, ms, 0x81A6, w, h); glBindFramebuffer(0x8D40, msF); glFramebufferRenderbuffer(0x8D40, 0x8CE0, 0x8D41, msC); glFramebufferRenderbuffer(0x8D40, 0x8D00, 0x8D41, msD); GLenum st = glCheckFramebufferStatus(0x8D40);
  for (int i = 0; i < 2; i++) { glActiveTexture(0x84C3); glBindTexture(GL_TEXTURE_2D, i ? fnT : rsT); glTexImage2D(GL_TEXTURE_2D, 0, 0x8058, i ? bw : w, i ? bh : h, 0, GL_RGBA, GL_UNSIGNED_BYTE, NULL); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR); glBindFramebuffer(0x8D40, i ? fnF : rsF); glFramebufferTexture2D(0x8D40, 0x8CE0, GL_TEXTURE_2D, i ? fnT : rsT, 0); GLenum s2 = glCheckFramebufferStatus(0x8D40); if (st == 0x8CD5) st = s2; } return st; }
// target(w, h, bw, bh, ms): w x h = ukuran gambar dalam, bw x bh = ukuran di layar, ms = sampel tepi
FN(n_target) { int w = I(0), h = I(1), bw = I(2), bh = I(3), ms = I(4); if (ms > samples) ms = samples; if (w != tgQ || h != tgH || bw != tgB || bh != tbH || ms != tgM) { tgQ = w; tgH = h; tgB = bw; tbH = bh; tgM = ms; if (!msF) { glGenFramebuffers(1, &msF); glGenRenderbuffers(1, &msC); glGenRenderbuffers(1, &msD); glGenFramebuffers(1, &rsF); glGenTextures(1, &rsT); glGenFramebuffers(1, &fnF); glGenTextures(1, &fnT); glGenBuffers(2, pbo); glGenQueries(4, tq); }
    GLenum st = targets(w, h, bw, bh, ms); if (st != 0x8CD5) { LOG("bingkai tidak lengkap %x (%d x %d, sampel %d), coba tanpa penghalus tepi\n", st, w, h, ms); samples = 0; targets(w, h, bw, bh, 0); } }
  if (tqN - tqR < 4) glBeginQuery(0x88BF, tq[tqN & 3]); return JS_NewInt32(c, msF); }
#ifdef CATAT
static int tepiN = 0; static void ev(const char *b);
// kedip satu gambar: petak layar yang berubah banyak lalu langsung kembali seperti semula. Itu tanda gangguan gambar, bukan gerakan
#define KW 172
#define KH 100
static int kedipN = 0, lewati = 0; static float terbesar = 0;
static void kedip(const uint32_t *p, int w, int h, int x0, int y0) { static float f[3][KH][KW][4]; static int n = 0, sk = 0; int c = n % 3, b = (n + 2) % 3, a = (n + 1) % 3;
  static uint32_t *sv[3]; static int sg[3][4], simpanN = 0; sv[c] = realloc(sv[c], (size_t)w * h * 4); memcpy(sv[c], p, (size_t)w * h * 4); sg[c][0] = w; sg[c][1] = h; sg[c][2] = x0; sg[c][3] = y0; memset(f[c], 0, sizeof f[c]); for (int y = 0; y < h; y++) { int sy = y0 + (h - 1 - y), gy = (sy + 16) >> 3; if (gy < 0 || gy >= KH) continue; for (int x = 0; x < w; x++) { uint32_t q = p[(size_t)y * w + x]; if (!(q >> 24)) continue; int gx = (x0 + x) >> 3; if (gx < 0 || gx >= KW) continue; float *v = f[c][gy][gx]; v[0] += q & 255; v[1] += q >> 8 & 255; v[2] += q >> 16 & 255; v[3] += q >> 24; } } n++; if (n < 4) return; if (lewati > 0) { lewati--; return; }
  // gambar ganjil memakai pose yang sama persis dengan gambar genap sebelumnya: keduanya harus sama. Beda berarti gangguan gambar.
  if (n & 1) return; int k = 0, mx = 0, my = 0; float mb = 0; for (int y = 0; y < KH; y++) for (int x = 0; x < KW; x++) { float d = 0; for (int i = 0; i < 4; i++) d += fabsf(f[c][y][x][i] - f[b][y][x][i]) / 64; if (d > 20) k++; if (d > mb) { mb = d; mx = x * 8; my = y * 8 - 16; } } if (mb > terbesar) terbesar = mb;
  if (k >= 1 && simpanN < 12) { int o[3] = {a, b, c}; for (int i = 0; i < 3; i++) { wchar_t W[120]; wsprintfW(W, L"Z:\\tmp\\kedip_%02d_%d.raw", simpanN, i); FILE *F = _wfopen(W, L"wb"); if (F) { fwrite(sg[o[i]], 4, 4, F); fwrite(sv[o[i]], 4, (size_t)sg[o[i]][0] * sg[o[i]][1], F); fclose(F); } } LOG("simpan %02d\n", simpanN); simpanN++; }
  if (k >= 1) { kedipN++; if (kedipN <= 60) { ev("globalThis.QQ=brain.act.n+' '+brain.act.t.toFixed(2)+' boneka '+brain.da.n+' u '+brain.u.toFixed(0)+' x '+brain.x.toFixed(0)+' y '+brain.y.toFixed(0)+' '+brain.mode+' '+brain.exprName"); JSValue g = JS_GetGlobalObject(cx), q = JS_GetPropertyStr(cx, g, "QQ"); const char *s = JS_ToCString(cx, q); LOG("KEDIP %d petak, terkuat %.0f di %d,%d saat %s\n", k, mb, mx, my, s); JS_FreeCString(cx, s); JS_FreeValue(cx, q); JS_FreeValue(cx, g); } } }
// titik berat gambar di layar: dengan pose yang dibekukan harus diam, walaupun bidang gambarnya terus berganti ukuran
static void pusat(const uint32_t *p, int w, int h, int x0, int y0) { static int n; static double ax, ay, aa, mx, my, ma; double sx = 0, sy = 0, sa = 0; for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { double a = p[(size_t)y * w + x] >> 24; sa += a; sx += a * x; sy += a * (h - 1 - y); } if (sa < 1) return; sx = sx / sa + x0; sy = sy / sa + y0; n++; if (n < 60) return; if (n == 60) { ax = sx; ay = sy; aa = sa; } if (fabs(sx - ax) > mx) mx = fabs(sx - ax); if (fabs(sy - ay) > my) my = fabs(sy - ay); if (fabs(sa / aa - 1) > ma) ma = fabs(sa / aa - 1); if (n % 60 == 0) LOG("bidang: %d gambar, geser terbesar x %.4f y %.4f px, beda terang %.5f, ukuran %d x %d\n", n, mx, my, ma, w, h); }
static void tepi(const char *apa, const uint32_t *p, int w, int h);
#endif
#ifdef CATAT
static void pusat(const uint32_t *p, int w, int h, int x0, int y0); static void kedip(const uint32_t *p, int w, int h, int x0, int y0);
static char faultN[24];
#endif
FN(n_show) { int x = I(0), y = I(1), w = I(2), h = I(3); ancX = I(4); ancY = I(5); if (tqN - tqR < 4) { glEndQuery(0x88BF); tqN++; } glBindFramebuffer(0x8CA8, msF); glBindFramebuffer(0x8CA9, rsF); glDisable(GL_BLEND); glBlitFramebuffer(0, 0, tgQ, tgH, 0, 0, tgQ, tgH, GL_COLOR_BUFFER_BIT, GL_NEAREST); GLuint rd = rsF; if (tgQ != w || tgH != h) { glBindFramebuffer(0x8CA8, rsF); glBindFramebuffer(0x8CA9, fnF); glBlitFramebuffer(0, 0, tgQ, tgH, 0, 0, w, h, GL_COLOR_BUFFER_BIT, GL_LINEAR); rd = fnF; }
  // waktu kerja kartu grafis, dibaca tanpa menunggu
  while (tqR < tqN) { GLuint ok = 0; glGetQueryObjectuiv(tq[tqR & 3], 0x8867, &ok); if (!ok) break; uint64_t ns = 0; glGetQueryObjectui64v(tq[tqR & 3], 0x8866, &ns); if (ns < 1500000000ull) gpuMs += (ns / 1e6 - gpuMs) * 0.2; tqR++; }
  // baca hasil lewat dua penyangga bergantian: bingkai ini dikirim, bingkai sebelumnya yang ditampilkan, jadi prosesor tidak menunggu kartu grafis
  int i = pqN & 1, j = i ^ 1; size_t z = (size_t)w * h * 4; glBindFramebuffer(0x8CA8, rd); glPixelStorei(GL_PACK_ALIGNMENT, 4); glBindBuffer(0x88EB, pbo[i]); if (pboZ[i] != z) { glBufferData(0x88EB, z, NULL, 0x88E1); pboZ[i] = z; } glReadPixels(0, 0, w, h, 0x80E1, 0x8367, NULL); pq[i].on = 1; pq[i].x = x; pq[i].y = y; pq[i].rw = w; pq[i].rh = h; pqN++; petS = w;
  if (pq[j].on && dib(&petD, pq[j].rw, pq[j].rh, 1)) { glBindBuffer(0x88EB, pbo[j]); GdiFlush(); glGetBufferSubData(0x88EB, 0, (size_t)pq[j].rw * pq[j].rh * 4, petD.px); if (!hidden) push(wPet, &petD, pq[j].x, pq[j].y, NULL);
#ifdef CATAT
    tepi("badan", petD.px, petD.w, petD.h);
    if (tepiMode == 3) kedip(petD.px, petD.w, petD.h, pq[j].x, pq[j].y);
    if (!strcmp(faultN, "bidang")) pusat(petD.px, petD.w, petD.h, pq[j].x, pq[j].y);
#endif
  }
  glBindBuffer(0x88EB, 0); return JS_UNDEFINED; }

// ------------------------------------------------------------------ kanvas 2D
typedef struct { plutovg_surface_t *s; plutovg_canvas_t *c; plutovg_matrix_t m, st[48]; int sp, w, h; float d0, d1, d2, d3; RECT was; } C2; static C2 c2s[5]; /* 1 ucapan, 2 camilan, 3 wajah, 4 papan pengingat */ static plutovg_font_face_t *face;
#define C2H C2 *k = &c2s[I(0)]; if (!k->c) return JS_UNDEFINED
static void nodirt(C2 *k) { k->d0 = k->d1 = 1e9f; k->d2 = k->d3 = -1e9f; }
static void c2make(C2 *k, void *px, int w, int h) { if (k->c) { plutovg_canvas_destroy(k->c); plutovg_surface_destroy(k->s); } k->s = px ? plutovg_surface_create_for_data(px, w, h, w * 4) : plutovg_surface_create(w, h); k->c = plutovg_canvas_create(k->s); k->w = w; k->h = h; k->sp = 0; plutovg_matrix_init_identity(&k->m); nodirt(k); k->was = (RECT){0, 0, w, h}; }
static void dirt(C2 *k, float w) { plutovg_rect_t r; plutovg_canvas_fill_extents(k->c, &r); if (!(r.w >= 0) || !(r.h >= 0)) return; w += 2; if (r.x - w < k->d0) k->d0 = r.x - w; if (r.y - w < k->d1) k->d1 = r.y - w; if (r.x + r.w + w > k->d2) k->d2 = r.x + r.w + w; if (r.y + r.h + w > k->d3) k->d3 = r.y + r.h + w; }
static int dirty(C2 *k, RECT *o) { if (k->d2 < k->d0) return 0; o->left = k->d0 < 0 ? 0 : (int)k->d0; o->top = k->d1 < 0 ? 0 : (int)k->d1; o->right = k->d2 > k->w ? k->w : (int)ceilf(k->d2); o->bottom = k->d3 > k->h ? k->h : (int)ceilf(k->d3); return o->right > o->left && o->bottom > o->top; }
static void pt(C2 *k, float x, float y, float *a, float *b) { *a = k->m.a * x + k->m.c * y + k->m.e; *b = k->m.b * x + k->m.d * y + k->m.f; }
FN(n_c2new) { c2make(&c2s[3], NULL, I(0), I(1)); return JS_NewInt32(c, 3); }
FN(n_c2save) { C2H; if (k->sp < 48) k->st[k->sp++] = k->m; plutovg_canvas_save(k->c); return JS_UNDEFINED; }
FN(n_c2restore) { C2H; if (k->sp > 0) k->m = k->st[--k->sp]; plutovg_canvas_restore(k->c); return JS_UNDEFINED; }
FN(n_c2set) { C2H; k->m = (plutovg_matrix_t){F(1), F(2), F(3), F(4), F(5), F(6)}; return JS_UNDEFINED; }
FN(n_c2mul) { C2H; float a = F(1), b = F(2), cc = F(3), d = F(4), e = F(5), f = F(6); plutovg_matrix_t m = k->m, o; o.a = m.a * a + m.c * b; o.b = m.b * a + m.d * b; o.c = m.a * cc + m.c * d; o.d = m.b * cc + m.d * d; o.e = m.a * e + m.c * f + m.e; o.f = m.b * e + m.d * f + m.f; k->m = o; return JS_UNDEFINED; }
FN(n_c2begin) { C2H; plutovg_canvas_new_path(k->c); return JS_UNDEFINED; }
FN(n_c2close) { C2H; plutovg_canvas_close_path(k->c); return JS_UNDEFINED; }
FN(n_c2move) { C2H; float x, y; pt(k, F(1), F(2), &x, &y); plutovg_canvas_move_to(k->c, x, y); return JS_UNDEFINED; }
FN(n_c2line) { C2H; float x, y; pt(k, F(1), F(2), &x, &y); plutovg_canvas_line_to(k->c, x, y); return JS_UNDEFINED; }
FN(n_c2quad) { C2H; float x, y, a, b; pt(k, F(1), F(2), &x, &y); pt(k, F(3), F(4), &a, &b); plutovg_canvas_quad_to(k->c, x, y, a, b); return JS_UNDEFINED; }
FN(n_c2cubic) { C2H; float x, y, a, b, p, q; pt(k, F(1), F(2), &x, &y); pt(k, F(3), F(4), &a, &b); pt(k, F(5), F(6), &p, &q); plutovg_canvas_cubic_to(k->c, x, y, a, b, p, q); return JS_UNDEFINED; }
FN(n_c2ell) { C2H; float cx0 = F(1), cy0 = F(2), rx = F(3), ry = F(4), ro = F(5), a0 = F(6), a1 = F(7), cr = cosf(ro), sr = sinf(ro); int n = (int)ceilf(fabsf(a1 - a0) / 1.5708f - 1e-3f); if (n < 1) n = 1; float da = (a1 - a0) / n, kp = 4.f / 3.f * tanf(da / 4); 
#define EP(ux, uy, X, Y) { float ex = rx * (ux), ey = ry * (uy); pt(k, cx0 + ex * cr - ey * sr, cy0 + ex * sr + ey * cr, &X, &Y); }
  float x, y; EP(cosf(a0), sinf(a0), x, y); if (plutovg_path_get_elements(plutovg_canvas_get_path(k->c), NULL) == 0) plutovg_canvas_move_to(k->c, x, y); else plutovg_canvas_line_to(k->c, x, y);
  for (int i = 0; i < n; i++) { float t0 = a0 + i * da, t1 = t0 + da, c0 = cosf(t0), s0 = sinf(t0), c1 = cosf(t1), s1 = sinf(t1), ax, ay, bx, by; EP(c0 - kp * s0, s0 + kp * c0, ax, ay); EP(c1 + kp * s1, s1 - kp * c1, bx, by); EP(c1, s1, x, y); plutovg_canvas_cubic_to(k->c, ax, ay, bx, by, x, y); } return JS_UNDEFINED; }
FN(n_c2color) { C2H; plutovg_canvas_set_rgba(k->c, F(1), F(2), F(3), F(4)); return JS_UNDEFINED; }
FN(n_c2grad) { C2H; float p[6], s[80]; int t = I(1); floats(v[2], p, t ? 6 : 4); JSValue l = JS_GetPropertyStr(c, v[3], "length"); int n = (int)num(l) / 5; JS_FreeValue(c, l); if (n > 16) n = 16; floats(v[3], s, n * 5); float al = F(4); plutovg_gradient_stop_t g[16]; for (int i = 0; i < n; i++) { g[i].offset = s[i * 5]; g[i].color.r = s[i * 5 + 1]; g[i].color.g = s[i * 5 + 2]; g[i].color.b = s[i * 5 + 3]; g[i].color.a = s[i * 5 + 4] * al; } if (t) plutovg_canvas_set_radial_gradient(k->c, p[0], p[1], p[2], p[3], p[4], p[5], PLUTOVG_SPREAD_METHOD_PAD, g, n, &k->m); else plutovg_canvas_set_linear_gradient(k->c, p[0], p[1], p[2], p[3], PLUTOVG_SPREAD_METHOD_PAD, g, n, &k->m); return JS_UNDEFINED; }
FN(n_c2fill) { C2H; dirt(k, 0); plutovg_canvas_fill_preserve(k->c); return JS_UNDEFINED; }
FN(n_c2stroke) { C2H; float sc = sqrtf(fabsf(k->m.a * k->m.d - k->m.b * k->m.c)); int cap = I(2), jn = I(3); plutovg_canvas_set_line_width(k->c, F(1) * sc); plutovg_canvas_set_line_cap(k->c, cap == 1 ? PLUTOVG_LINE_CAP_ROUND : cap == 2 ? PLUTOVG_LINE_CAP_SQUARE : PLUTOVG_LINE_CAP_BUTT); plutovg_canvas_set_line_join(k->c, jn == 1 ? PLUTOVG_LINE_JOIN_ROUND : jn == 2 ? PLUTOVG_LINE_JOIN_BEVEL : PLUTOVG_LINE_JOIN_MITER); dirt(k, F(1) * sc * 1.5f); plutovg_canvas_stroke_preserve(k->c); return JS_UNDEFINED; }
FN(n_c2clip) { C2H; plutovg_canvas_clip_preserve(k->c); return JS_UNDEFINED; }
FN(n_c2rect) { C2H; float x = F(1), y = F(2), w = F(3), h = F(4), a, b; plutovg_canvas_new_path(k->c); pt(k, x, y, &a, &b); plutovg_canvas_move_to(k->c, a, b); pt(k, x + w, y, &a, &b); plutovg_canvas_line_to(k->c, a, b); pt(k, x + w, y + h, &a, &b); plutovg_canvas_line_to(k->c, a, b); pt(k, x, y + h, &a, &b); plutovg_canvas_line_to(k->c, a, b); plutovg_canvas_close_path(k->c); dirt(k, 0); plutovg_canvas_fill(k->c); return JS_UNDEFINED; }
FN(n_c2clear) { C2H; RECT r; if (!dirty(k, &r)) r = (RECT){0, 0, k->w, k->h}; unsigned char *d = plutovg_surface_get_data(k->s); int st = plutovg_surface_get_stride(k->s); for (int y = r.top; y < r.bottom; y++) memset(d + (size_t)y * st + r.left * 4, 0, (size_t)(r.right - r.left) * 4); k->was = r; nodirt(k); return JS_UNDEFINED; }
static float textw(float sz, const char *s, plutovg_path_t *into, const plutovg_matrix_t *m) { float x = 0; plutovg_text_iterator_t it; plutovg_text_iterator_init(&it, s, -1, PLUTOVG_TEXT_ENCODING_UTF8); while (plutovg_text_iterator_has_next(&it)) { plutovg_codepoint_t cp = plutovg_text_iterator_next(&it); plutovg_path_t *p = plutovg_path_create(); float a = plutovg_font_face_get_glyph_path(face, sz, x, 0, cp, p); if (into) plutovg_path_add_path(into, p, m); plutovg_path_destroy(p); x += a; } return x; }
FN(n_c2measure) { const char *s = JS_ToCString(c, v[1]); float w = textw(F(0), s, NULL, NULL); JS_FreeCString(c, s); return JS_NewFloat64(c, w); }
FN(n_c2text) { C2H; const char *s = JS_ToCString(c, v[2]); plutovg_matrix_t m = k->m; float x = F(3), y = F(4); m.e = k->m.a * x + k->m.c * y + k->m.e; m.f = k->m.b * x + k->m.d * y + k->m.f; plutovg_canvas_new_path(k->c); textw(F(1), s, plutovg_canvas_get_path(k->c), &m); JS_FreeCString(c, s); return JS_UNDEFINED; }
FN(n_faceTex) { C2 *k = &c2s[I(1)]; static int fw = 0; int first = faceFirst || fw != k->w; fw = k->w; glActiveTexture(0x84C1); glBindTexture(GL_TEXTURE_2D, I(0)); glPixelStorei(GL_UNPACK_ALIGNMENT, 4); void *p = plutovg_surface_get_data(k->s); if (first) glTexImage2D(GL_TEXTURE_2D, 0, 0x8058, k->w, k->h, 0, 0x80E1, 0x8367, p); else glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, k->w, k->h, 0x80E1, 0x8367, p); glGenerateMipmap(GL_TEXTURE_2D); if (first) { glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, 0x2703); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, 0x812F); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, 0x812F); faceFirst = 0; } return JS_UNDEFINED; }
// kanvas tulisan papan pengingat (tekstur keempat)
FN(n_signNew) { c2make(&c2s[4], NULL, I(0), I(1)); return JS_NewInt32(c, 4); }
FN(n_signTex) { C2 *k = &c2s[4]; glActiveTexture(0x84C4); glBindTexture(GL_TEXTURE_2D, I(0)); glPixelStorei(GL_UNPACK_ALIGNMENT, 4); glTexImage2D(GL_TEXTURE_2D, 0, 0x8058, k->w, k->h, 0, 0x80E1, 0x8367, plutovg_surface_get_data(k->s)); glGenerateMipmap(GL_TEXTURE_2D); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, 0x2703); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, 0x812F); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, 0x812F); glActiveTexture(0x84C0); return JS_UNDEFINED; }
static int layOn[3];
FN(n_layer) { int i = I(0), w = I(1), h = I(2); if (!layD[i].bm || layD[i].w != w || layD[i].h != h) { if (!dib(&layD[i], w, h, 0)) return JS_FALSE; c2make(&c2s[i], layD[i].px, w, h); } return JS_TRUE; }
FN(n_showLayer) { int i = I(0);
#ifdef CATAT
  if (i == 1 && layD[1].px) tepi("ucapan", layD[1].px, layD[1].w, layD[1].h);
#endif
  C2 *k = &c2s[i]; RECT r, u = k->was; if (dirty(k, &r)) UnionRect(&u, &u, &r); GdiFlush(); if (!hidden && layD[i].px) push(wLay[i], &layD[i], I(1), I(2), layOn[i] && k->w * k->h > 600000 ? &u : NULL); /* kirim sebagian saja kalau lapisannya besar */ if (!layOn[i] && !menuOn) { layOn[i] = 1; if (!hidden) ShowWindow(wLay[i], SW_SHOWNOACTIVATE); } /* balon baru tidak muncul di atas menu yang sedang terbuka */ return JS_UNDEFINED; }
FN(n_hideLayer) { int i = I(0); if (layOn[i]) { layOn[i] = 0; ShowWindow(wLay[i], SW_HIDE); } return JS_UNDEFINED; }

// ------------------------------------------------------------------ fisika versi C, sama persis dengan js/phys.js
static void *prop(JSValueConst o, const char *n) { JSValue p = JS_GetPropertyStr(cx, o, n); void *r = ta(p, NULL); JS_FreeValue(cx, p); return r; }
static double pnum(JSValueConst o, const char *n) { JSValue p = JS_GetPropertyStr(cx, o, n); double r = num(p); JS_FreeValue(cx, p); return r; }
FN(n_phys) {
  JSValueConst o = v[0]; float dt = F(1); int sub = I(2), iters = I(3), n = (int)pnum(o, "n"), nc = (int)pnum(o, "nc"), ncol = (int)pnum(o, "ncol"); float fl = (float)pnum(o, "floor"); double tm = pnum(o, "time");
  float *P = prop(o, "P"), *V = prop(o, "V"), *O = prop(o, "O"), *T = prop(o, "T"), *W = prop(o, "W"), *K = prop(o, "K"), *Z = prop(o, "Z"), *D = prop(o, "D"), *G = prop(o, "G"), *A = prop(o, "A"), *S = prop(o, "S"), *U = prop(o, "U"), *cg = prop(o, "cg"), *col = prop(o, "col"), *gu = prop(o, "gust"), *cr = prop(o, "cr"), *cs = prop(o, "cs"); int *B = prop(o, "B"), *cb = prop(o, "cbit"), *ca = prop(o, "ca"), *cbb = prop(o, "cb"), *ct = prop(o, "ct"), *La = prop(o, "La"), *Lb = prop(o, "Lb"), nL = (int)pnum(o, "nL"); float *Lr = prop(o, "Lr"); float w[3]; JSValue wv = JS_GetPropertyStr(c, o, "wind"); floats(wv, w, 3); JS_FreeValue(c, wv);
  float h = dt / sub, gr2 = gu[6] * gu[6]; const float g = -11.5f;
  for (int s = 0; s < sub; s++) { tm += h; float t = (float)fmod(tm, 6283.18530718);
    for (int i = 0, k = 0; i < n; i++, k += 3) { O[k] = P[k]; O[k + 1] = P[k + 1]; O[k + 2] = P[k + 2]; if (W[i] == 0) { P[k] = T[k]; P[k + 1] = T[k + 1]; P[k + 2] = T[k + 2]; continue; }
      float vx = V[k], vy = V[k + 1], vz = V[k + 2], x = P[k], y = P[k + 1], z = P[k + 2], a = A[i], dr = 1 / (1 + D[i] * h), n1 = 0, n2 = 0; if (a > 0) { n1 = sinf(t * 2.1f + x * 2.3f + y * 1.7f); n2 = sinf(t * 3.3f + y * 2.9f - z * 2.1f); }
      { float gi = G[i] * g; vx += h * a * (w[0] + n1 * 0.55f); vz += h * a * (w[2] + n2 * 0.55f); if (U[i] > 0) { vx += h * gi * cg[0]; vy += h * (gi * cg[1] + a * (w[1] + n2 * 0.22f)); vz += h * gi * cg[2]; } else vy += h * (gi + a * (w[1] + n2 * 0.22f)); }
      if (gu[7] > 0) { float dx = x - gu[0], dy = y - gu[1], dz = (z - gu[2]) * 0.6f, q = dx * dx + dy * dy + dz * dz; if (q < gr2) { float f = 1 - q / gr2, m = gu[7] * f * f * a * h; vx += (gu[3] + dx * 0.9f) * m; vy += (gu[4] + dy * 0.6f) * m; vz += (gu[5] - 0.3f * fabsf(gu[3])) * m; } }
      vx *= dr; vy *= dr; vz *= dr; float k0 = K[i]; if (k0 > 0) { float f = 1 + 2 * h * Z[i] * k0, ho = h * k0 * k0, hh = h * ho, di = 1 / (f + hh); x = (f * x + h * vx + hh * T[k]) * di; y = (f * y + h * vy + hh * T[k + 1]) * di; z = (f * z + h * vz + hh * T[k + 2]) * di; } else { x += h * vx; y += h * vy; z += h * vz; } P[k] = x; P[k + 1] = y; P[k + 2] = z; }
    for (int it = 0; it < iters; it++) for (int q = 0; q < nc; q++) { int a = ca[q], b = cbb[q], i = a * 3, j = b * 3; float wa = W[a], wb = W[b], ws = wa + wb; if (ws == 0) continue; float dx = P[j] - P[i], dy = P[j + 1] - P[i + 1], dz = P[j + 2] - P[i + 2], l = sqrtf(dx * dx + dy * dy + dz * dz) + 1e-9f; if (ct[q] == 1 && l < cr[q]) continue; if (ct[q] == 2 && l > cr[q]) continue; float m = (l - cr[q]) / l * cs[q] / ws, ma = m * wa, mb = m * wb; P[i] += dx * ma; P[i + 1] += dy * ma; P[i + 2] += dz * ma; P[j] -= dx * mb; P[j + 1] -= dy * mb; P[j + 2] -= dz * mb; }
    for (int q = 0; q < nL; q++) { int j = Lb[q]; if (W[j] == 0) continue; float *a = P + La[q] * 3, *b = P + j * 3, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dx * dx + dy * dy + dz * dz, r = Lr[q]; if (l2 > r * r) { float f = r / sqrtf(l2); b[0] = a[0] + dx * f; b[1] = a[1] + dy * f; b[2] = a[2] + dz * f; } }
    for (int i = 0, k = 0; i < n; i++, k += 3) { if (W[i] == 0) { V[k] = V[k + 1] = V[k + 2] = 0; continue; } float fr = 1; int bit = B[i]; if (bit) { float sk = S[i];
        for (int q = 0; q < ncol; q++) { if (!(cb[q] & bit)) continue; float *f = col + q * 8, bx = f[3] - f[0], by = f[4] - f[1], bz = f[5] - f[2], r = f[6] + sk, px = P[k] - f[0], py = P[k + 1] - f[1], pz = P[k + 2] - f[2], bb = bx * bx + by * by + bz * bz, u = bb > 1e-8f ? (px * bx + py * by + pz * bz) / bb : 0; u = u < 0 ? 0 : u > 1 ? 1 : u; float dx = px - bx * u, dy = py - by * u, dz = pz - bz * u, d2 = dx * dx + dy * dy + dz * dz; if (d2 < r * r) { float d = sqrtf(d2) + 1e-9f, m = r / d; P[k] = f[0] + bx * u + dx * m; P[k + 1] = f[1] + by * u + dy * m; P[k + 2] = f[2] + bz * u + dz * m; fr = 0.90f; } }
        float fy = fl + sk; if ((bit & 256) && P[k + 1] < fy) { P[k + 1] = fy; fr = 0.7f; } }
      float ih = fr / h, vx = (P[k] - O[k]) * ih, vy = (P[k + 1] - O[k + 1]) * ih, vz = (P[k + 2] - O[k + 2]) * ih, sp = vx * vx + vy * vy + vz * vz; if (!(sp < 1e10f)) { P[k] = T[k]; P[k + 1] = T[k + 1]; P[k + 2] = T[k + 2]; V[k] = V[k + 1] = V[k + 2] = 0; continue; } if (sp > 900) { float m = 30 / sqrtf(sp); vx *= m; vy *= m; vz *= m; } V[k] = vx; V[k + 1] = vy; V[k + 2] = vz; } }
  JS_SetPropertyStr(c, o, "time", JS_NewFloat64(c, tm)); return JS_UNDEFINED; }
FN(n_xform) { float m[16]; floats(v[0], m, 16); size_t nb; float *r = ta(v[1], NULL); int *id = ta(v[2], &nb); float *T = ta(v[3], NULL); int n = (int)(nb / 4); for (int i = 0; i < n; i++, r += 3) { float *o = T + id[i] * 3, x = r[0], y = r[1], z = r[2]; o[0] = m[0] * x + m[4] * y + m[8] * z + m[12]; o[1] = m[1] * x + m[5] * y + m[9] * z + m[13]; o[2] = m[2] * x + m[6] * y + m[10] * z + m[14]; } return JS_UNDEFINED; }
FN(n_rows) { size_t nb; float *P = ta(v[0], NULL), *N = ta(v[1], NULL); int NW = I(2), *sp = ta(v[3], &nb), n = (int)(nb / 4); for (int s = 0; s < n; s += 3) { float *o = N + sp[s] * NW * 4, *p = P + sp[s + 1] * 3; for (int i = 0; i < sp[s + 2]; i++, o += 4, p += 3) { o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; o[3] = 1; } } return JS_UNDEFINED; }

// data model hanya dibaca, tidak pernah dibebaskan
FN(n_meshBin) { return JS_NewArrayBuffer(c, (uint8_t*)MESH, sizeof MESH, 0, NULL, NULL, 0); }
FN(n_meshJson) { return JS_NewStringLen(c, MESHJ, sizeof MESHJ - 1); }
FN(n_kos) { const char *t = JS_ToCString(c, v[0]); JSValue r = JS_UNDEFINED; for (size_t i = 0; t && i < sizeof KOS / sizeof *KOS; i++) if (!strcmp(t, KOS[i].n)) { r = JS_NewArrayBuffer(c, (uint8_t*)KOS[i].p, KOS[i].z, 0, NULL, NULL, 0); break; } JS_FreeCString(c, t); return JS_IsUndefined(r) ? JS_ThrowTypeError(c, "kostum tidak ada") : r; }
FN(n_teks) { size_t z = 0; uint8_t *p = JS_GetArrayBuffer(c, &z, v[0]); size_t o = (size_t)I(1), n = (size_t)I(2); if (!p || o > z || n > z - o) return JS_ThrowRangeError(c, "di luar berkas"); return JS_NewStringLen(c, (char*)p + o, n); }
// membuang satu bentuk dari kartu grafis: larik simpul beserta kedua penyangganya
FN(n_buang) { GLuint a = (GLuint)I(0), q[2] = {0, 0}; if (!a) return JS_UNDEFINED; GLint x = 0; glBindVertexArray(a); glGetIntegerv(0x8895, &x); q[0] = (GLuint)x; glGetVertexAttribiv(0, 0x889F, &x); q[1] = (GLuint)x; glBindVertexArray(0); glDeleteVertexArrays(1, &a); glDeleteBuffers(2, q); return JS_UNDEFINED; }
FN(n_area) { int i = I(0); return JS_NewInt32(c, i == 0 ? area.left : i == 1 ? area.top : i == 2 ? area.right : i == 3 ? area.bottom : monB); }
FN(n_dpi) { return JS_NewFloat64(c, DPI); }
// batas titik-titik di layar, sama dengan R.K.extent
FN(n_extent) { float *P = ta(v[0], NULL), m[16], *e = ta(v[4], NULL); size_t nb = 0; int *id = ta(v[1], &nb); floats(v[2], m, 16); float r = F(3), x0 = e[0], y0 = e[1], x1 = e[2], y1 = e[3]; for (size_t n = 0; n < nb / 4; n++) { const float *p = P + id[n] * 3; float w = 1 / (m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]), X = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) * w, Y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) * w, q = r * w; if (X - q < x0) x0 = X - q; if (Y - q < y0) y0 = Y - q; if (X + q > x1) x1 = X + q; if (Y + q > y1) y1 = Y + q; } e[0] = x0; e[1] = y0; e[2] = x1; e[3] = y1; return JS_UNDEFINED; }
FN(n_daya);
FN(n_arg) { return JS_NewInt32(c, argSize); }
FN(n_born) { int k = I(0); return JS_NewInt32(c, k == 0 ? bornN : k == 1 ? bornX : bornF); }
static int en = 0; // 0 = Indonesia, 1 = English
#define T(a, b) (en ? L##b : L##a)
FN(n_lang) { return JS_NewInt32(c, en); }
FN(n_soft) { const char *r = (const char*)glGetString(GL_RENDERER); return JS_NewBool(c, r && (strstr(r, "llvmpipe") || strstr(r, "GDI Generic") || strstr(r, "Basic Render") || strstr(r, "SwiftShader") || strstr(r, "softpipe"))); }
FN(n_keep) { keepX = I(0); keepH = I(1); keepF = I(2); return JS_UNDEFINED; }
FN(n_plat) { int i = I(0), k = I(1); return JS_NewInt32(c, k == 0 ? plats[i].id : k == 1 ? plats[i].x0 : k == 2 ? plats[i].x1 : plats[i].y); }
#ifdef CATAT
static double qpc(void);
FN(n_log) { const char *s = JS_ToCString(c, v[0]); LOG("%s\n", s); JS_FreeCString(c, s); return JS_UNDEFINED; }
FN(n_now) { return JS_NewFloat64(c, qpc()); }
FN(n_tetap) { return JS_NewInt32(c, potret ? 1 : tepiMode == 3 ? 2 : 0); }
#endif
// ------------------------------------------------------------------ pengingat: membaca daftar kegiatan dari GitHub, lonceng, dan jam dinding
#if defined(CATAT) && !defined(ASLI) // server tiruan untuk uji
#define TUAN L"127.0.0.1"
#define PINTU 8124
#define AMAN 0
#else
#define TUAN L"api.github.com"
#define PINTU INTERNET_DEFAULT_HTTPS_PORT
#define AMAN WINHTTP_FLAG_SECURE
#endif
#ifdef ASLI
#define OTOMATIS WINHTTP_ACCESS_TYPE_DEFAULT_PROXY
#else
#define OTOMATIS 4 // ikut pengaturan proxy Windows
#endif
#define JALUR L"/repos/Bimo-Hadi/Shimeji-Desktop/issues?state=open&per_page=100&creator=Bimo-Hadi"
#define HALAMAN L"https://bimo-hadi.github.io/Shimeji-Desktop/"
static char *volatile kabarBaru; static HANDLE evKabar; static volatile LONG jaringSt = 0, jaringN = 0; static volatile LONG64 rajin = 0; // jaringSt: 0 belum, 1 tersambung, 2 gagal. rajin: sampai kapan GitHub dibaca tiap menit, yaitu setelah halaman pengingat dibuka
static DWORD WINAPI jaring(void *p) { // berjalan di belakang supaya Rona tidak pernah tersendat menunggu internet
  static wchar_t tag[160] = L""; int gagal = 0; Sleep(1500);
  for (;;) { int ok = 0; HINTERNET s = WinHttpOpen(L"Rona-Shimeji-Desktop", OTOMATIS, NULL, NULL, 0); if (!s) s = WinHttpOpen(L"Rona-Shimeji-Desktop", WINHTTP_ACCESS_TYPE_DEFAULT_PROXY, NULL, NULL, 0);
    if (s) { WinHttpSetTimeouts(s, 8000, 8000, 10000, 15000); HINTERNET c = WinHttpConnect(s, TUAN, PINTU, 0), r = c ? WinHttpOpenRequest(c, L"GET", JALUR, NULL, WINHTTP_NO_REFERER, WINHTTP_DEFAULT_ACCEPT_TYPES, AMAN) : NULL; wchar_t h[320]; lstrcpyW(h, L"Accept: application/vnd.github+json"); if (tag[0]) { lstrcatW(h, L"\r\nIf-None-Match: "); lstrcatW(h, tag); }
      if (r && WinHttpSendRequest(r, h, (DWORD)-1, WINHTTP_NO_REQUEST_DATA, 0, 0, 0) && WinHttpReceiveResponse(r, NULL)) { DWORD code = 0, z = sizeof code; WinHttpQueryHeaders(r, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER, NULL, &code, &z, NULL); if (code == 304) ok = 1;
        if (code == 200) { size_t n = 0, cap = 1 << 16; char *b = malloc(cap); DWORD got = 0; int baik = 1; while (b) { if (cap - n < 16385) { if (cap >= (size_t)4 << 20) { baik = 0; break; } cap *= 2; char *q = realloc(b, cap); if (!q) { baik = 0; break; } b = q; } if (!WinHttpReadData(r, b + n, 16384, &got)) { baik = 0; break; } if (!got) break; n += got; }
          if (b && baik && n) { b[n] = 0; wchar_t t[160]; z = sizeof t; if (WinHttpQueryHeaders(r, WINHTTP_QUERY_ETAG, NULL, t, &z, NULL)) lstrcpyW(tag, t); char *old = InterlockedExchangePointer((void *volatile *)&kabarBaru, b); free(old); ok = 1; } else free(b); } LOG("jaring: kode %d\n", (int)code); } else LOG("jaring: gagal %d\n", (int)GetLastError()); if (r) WinHttpCloseHandle(r); if (c) WinHttpCloseHandle(c); WinHttpCloseHandle(s); }
    gagal = ok ? 0 : gagal + 1; InterlockedExchange(&jaringSt, ok ? 1 : 2); InterlockedIncrement(&jaringN); WaitForSingleObject(evKabar, ok ? ((LONG64)GetTickCount64() < rajin ? 60000 : 240000) : gagal < 5 ? 45000 : 300000); }
}
// lonceng lembut empat nada, dibuat sendiri di memori
static void lonceng(void) { enum { R = 22050, L = R * 17 / 10 }; static struct { char a[4]; DWORD n; char b[8]; DWORD f; WORD fmt, ch; DWORD hz, bps; WORD al, bit; char d[4]; DWORD m; short s[L]; } w; static BOOL (WINAPI *main)(LPCWSTR, HMODULE, DWORD); static int siap = 0;
  if (!siap) { siap = 1; HMODULE m = LoadLibraryW(L"winmm"); if (m) main = (void*)GetProcAddress(m, "PlaySoundW"); memcpy(w.a, "RIFF", 4); w.n = sizeof w - 8; memcpy(w.b, "WAVEfmt ", 8); w.f = 16; w.fmt = 1; w.ch = 1; w.hz = R; w.bps = R * 2; w.al = 2; w.bit = 16; memcpy(w.d, "data", 4); w.m = sizeof w.s; static const float F0[4] = {659.26f, 830.61f, 987.77f, 1318.51f}, H[3][3] = {{1, .17f, 4.6f}, {2.76f, .036f, 11.f}, {5.4f, .012f, 26.f}};
    for (int i = 0; i < L; i++) { float v = 0; for (int k = 0; k < 4; k++) { float t = (float)i / R - .01f - k * .16f; if (t < 0) continue; float at = t < .005f ? t / .005f : 1; for (int j = 0; j < 3; j++) v += sinf(6.2831853f * F0[k] * H[j][0] * t) * H[j][1] * expf(-t * H[j][2]) * at; } float e = i > L - 2205 ? (L - i) / 2205.f : 1; v = v * e; w.s[i] = (short)(tanhf(v * 1.2f) * 26000); } }
  if (main) main((LPCWSTR)&w, NULL, SND_MEMORY | SND_ASYNC | SND_NODEFAULT); LOG("lonceng\n"); }
FN(n_bunyi) { lonceng(); return JS_UNDEFINED; }
// jam dinding komputer sebagai milidetik (dihitung seolah UTC, jadi zona waktu tidak pernah menggesernya)
#ifdef CATAT
static double jamUji = 0;
#endif
FN(n_wall) { SYSTEMTIME t; GetLocalTime(&t); int y = t.wYear, m = t.wMonth, d = t.wDay; y -= m <= 2; int e = y / 400; unsigned q = (unsigned)(y - e * 400), n = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1, o = q * 365 + q / 4 - q / 100 + n; double hari = (double)e * 146097 + (int)o - 719468, ms = ((hari * 24 + t.wHour) * 60 + t.wMinute) * 60000.0 + t.wSecond * 1000.0 + t.wMilliseconds;
#ifdef CATAT
  if (potret) return JS_NewFloat64(c, 1798106400000.0 + 630000);
  if (jamUji != 0) ms += jamUji;
#endif
  return JS_NewFloat64(c, ms); }
FN(n_net) { return JS_NewInt32(c, jaringSt); }

static const struct { const char *n; JSCFunction *f; int a; } NF[] = {
#define E(n, a) { #n, n_##n, a }
  E(target, 5), E(show, 6), E(extent, 5), E(born, 1), E(soft, 0), E(lang, 0), E(keep, 3), E(c2new, 2), E(c2save, 1), E(c2restore, 1), E(c2set, 7), E(c2mul, 7), E(c2begin, 1), E(c2close, 1), E(c2move, 3), E(c2line, 3), E(c2quad, 5), E(c2cubic, 7), E(c2ell, 8), E(c2color, 5), E(c2grad, 5), E(c2fill, 1), E(c2stroke, 4), E(c2clip, 1), E(c2rect, 5), E(c2clear, 1), E(c2measure, 2), E(c2text, 5), E(faceTex, 2), E(layer, 3), E(showLayer, 3), E(hideLayer, 1), E(phys, 4), E(xform, 4), E(rows, 4), E(meshBin, 0), E(meshJson, 0), E(kos, 1), E(teks, 3), E(buang, 1), E(daya, 0), E(area, 1), E(dpi, 0), E(arg, 0), E(plat, 2), E(signNew, 2), E(signTex, 1), E(bunyi, 0), E(wall, 0), E(net, 0),
#ifdef CATAT
#ifdef PERIKSAGL
  E(log, 1),
#endif
  E(now, 0), E(tetap, 0),
#endif
#undef E
};

static int onInterrupt(JSContext *r, void *o) { return jsUntil > 0 && qpc() > jsUntil; }
static int failed = 0, awalN = 60;
static double call(const char *fn, int n, const double *a) { JSValue g = JS_GetGlobalObject(cx), f = JS_GetPropertyStr(cx, g, fn), av[16]; for (int i = 0; i < n; i++) av[i] = JS_NewFloat64(cx, a[i]); jsUntil = qpc() + (awalN > 0 ? awalN--, 45 : 3); /* gambar-gambar pertama masih menyiapkan kartu grafisnya */ JSValue r = JS_Call(cx, f, g, n, av); jsUntil = 0; double d = 0; if (JS_IsException(r)) { report(fn); failed = 1; } else JS_ToFloat64(cx, &d, r); JS_FreeValue(cx, r); JS_FreeValue(cx, f); JS_FreeValue(cx, g); if (failed && strcmp(fn, "pulih")) { failed = 0; trouble(); } return d; }
// sama seperti call, tapi mengirim satu teks
static double callS(const char *fn, const char *s) { JSValue g = JS_GetGlobalObject(cx), f = JS_GetPropertyStr(cx, g, fn), a = JS_NewString(cx, s); jsUntil = qpc() + (awalN > 0 ? 45 : 3); JSValue r = JS_Call(cx, f, g, 1, &a); jsUntil = 0; double d = 0; if (JS_IsException(r)) { report(fn); failed = 1; } else JS_ToFloat64(cx, &d, r); JS_FreeValue(cx, r); JS_FreeValue(cx, a); JS_FreeValue(cx, f); JS_FreeValue(cx, g); if (failed) { failed = 0; trouble(); } return d; }
// setelah galat: pulihkan otak Rona. Kalau berulang terus dalam waktu singkat, mulai ulang programnya.
static void trouble(void) { static double t[15]; static int n = 0; double now = qpc(), old = t[n % 15]; t[n % 15] = now; n++; if (n % 4 == 0) JS_RunGC(rt); call("pulih", 0, NULL); if (failed) { failed = 0; LOG("pemulihan gagal\n"); relaunch(); } if (n > 15 && now - old < 10) relaunch(); }

// ------------------------------------------------------------------ mulai ulang sendiri kalau program macet atau jatuh (paling banyak 3 kali berturut-turut)
static void relaunch(void) {
  static volatile LONG once = 0; if (InterlockedExchange(&once, 1)) { Sleep(INFINITE); return; } int n = qpc() - startT > 300 ? 1 : bornN + 1; LOG("mulai ulang ke-%d\n", n);
  if (n <= 3) { static wchar_t exe[1024], cmd[1400]; DWORD k = GetModuleFileNameW(NULL, exe, 1024); if (k && k < 1024) { wsprintfW(cmd, L"\"%s\" /pulih %d %d %d %d", exe, n, keepX, keepH, keepF); STARTUPINFOW si = {sizeof si}; PROCESS_INFORMATION pi; if (CreateProcessW(exe, cmd, NULL, NULL, FALSE, 0, NULL, NULL, &si, &pi)) LOG("proses baru jalan\n"); } }
  TerminateProcess(GetCurrentProcess(), 3); }
static LONG WINAPI onCrash(EXCEPTION_POINTERS *e) { LOG("jatuh: kode %lx\n", e->ExceptionRecord->ExceptionCode); relaunch(); return EXCEPTION_EXECUTE_HANDLER; }
static void onAbort(int s) { relaunch(); }
static DWORD WINAPI watchdog(void *p) { LONG last = -1; int still = 0; for (;;) { Sleep(2000); LONG b = beat; if (b != last || menuOn) { last = b; still = 0; } else if (++still >= 8) { LOG("macet 16 detik\n"); relaunch(); } } }

// ------------------------------------------------------------------ membaca desktop (hanya membaca)
typedef HRESULT (WINAPI *DwmGet)(HWND, DWORD, PVOID, DWORD); static DwmGet dwmGet;
static RECT seen[64]; static int nseen;
static BOOL CALLBACK eachWin(HWND h, LPARAM lp) {
  if (h == wPet || h == wLay[1] || h == wLay[2] || !IsWindowVisible(h) || IsIconic(h) || nseen >= 64) return TRUE; LONG ex = GetWindowLongW(h, GWL_EXSTYLE); if (ex & (WS_EX_TOOLWINDOW | WS_EX_TRANSPARENT)) return TRUE; DWORD ck = 0; if (dwmGet) dwmGet(h, 14, &ck, sizeof ck); if (ck) return TRUE;
  wchar_t cl[64] = L""; GetClassNameW(h, cl, 64); if (!wcscmp(cl, L"Progman") || !wcscmp(cl, L"WorkerW") || !wcscmp(cl, L"Shell_TrayWnd") || !wcscmp(cl, L"Shell_SecondaryTrayWnd")) return TRUE;
  RECT r; if (!dwmGet || dwmGet(h, 9, &r, sizeof r) != S_OK) GetWindowRect(h, &r); if (r.right - r.left < 120 || r.bottom - r.top < 60) return TRUE;
  // bagian tepi atas yang tidak tertutup jendela lain di depannya
  if (r.top > area.top + 40 && r.top < area.bottom - 60 && r.left < area.right && r.right > area.left && nplat < 24) { int a = r.left > area.left ? r.left : area.left, b = r.right < area.right ? r.right : area.right; for (int i = 0; i < nseen && a < b; i++) { RECT *s = &seen[i]; if (s->top - 2 <= r.top && s->bottom > r.top - 8) { if (s->left <= a && s->right >= b) a = b; else if (s->left <= a && s->right > a) a = s->right; else if (s->right >= b && s->left < b) b = s->left; else if (s->left > a && s->right < b) { if (s->left - a > b - s->right) b = s->left; else a = s->right; } } } if (b - a > 90) { plats[nplat].id = (int)((uintptr_t)h & 0x7fffffff) | 1; plats[nplat].x0 = a; plats[nplat].x1 = b; plats[nplat].y = r.top; nplat++; } }
  seen[nseen++] = r; return TRUE; }
static void scan(void) { nplat = nseen = 0; EnumWindows(eachWin, 0); }
static double qpc(void) { static LARGE_INTEGER f; LARGE_INTEGER t; if (!f.QuadPart) QueryPerformanceFrequency(&f); QueryPerformanceCounter(&t); return (double)t.QuadPart / f.QuadPart; }
static void showAll(int on) { ShowWindow(wPet, on ? SW_SHOWNOACTIVATE : SW_HIDE); for (int i = 1; i < 3; i++) if (layOn[i]) ShowWindow(wLay[i], on ? SW_SHOWNOACTIVATE : SW_HIDE); }

static int pulang = 0; /* keluar sebentar untuk mengingatkan, lalu sembunyi lagi */ static NOTIFYICONDATAW nid; static double tLast, tScan, tFull, tTop; static int rate = 2, frames = 0; static double fpsT, cpuT;
static void tray(int on) { if (on) { if (nid.cbSize) return; nid.cbSize = sizeof nid; nid.hWnd = wCtl; nid.uID = 1; nid.uFlags = NIF_ICON | NIF_MESSAGE | NIF_TIP; nid.uCallbackMessage = WM_APP + 1; nid.hIcon = LoadImageW(hin, MAKEINTRESOURCEW(1), IMAGE_ICON, GetSystemMetrics(SM_CXSMICON), GetSystemMetrics(SM_CYSMICON), LR_DEFAULTCOLOR); if (!nid.hIcon) nid.hIcon = LoadIconW(NULL, (LPCWSTR)IDI_APPLICATION); lstrcpyW(nid.szTip, en ? L"Rona, click for the menu" : L"Rona, klik untuk menu"); Shell_NotifyIconW(NIM_ADD, &nid); } else if (nid.cbSize) { Shell_NotifyIconW(NIM_DELETE, &nid); nid.cbSize = 0; } }

static double costNow = 0; static GLenum (APIENTRY *glStatus)(void); static double step60 = 1 / 60.0, stepNow = 1 / 60.0; static HMONITOR monWas; typedef HRESULT (WINAPI *DpiGet)(HMONITOR, int, UINT*, UINT*); static DpiGet dpiGet;
static int reGL(void);
static int sisaBaterai = 100;
FN(n_daya) { return JS_NewInt32(c, !(battery & 1) ? 0 : sisaBaterai <= 20 ? 2 : 1); }
// "Pengaturan Rona.txt" di sebelah Rona.exe: hanya dibaca. Bimo yang mengisinya, dan isinya dibaca lagi setiap kali berkasnya disimpan
static wchar_t berkasP[1100]; static FILETIME waktuP; static int adaP = -1;
static void pengaturan(void) { WIN32_FILE_ATTRIBUTE_DATA d; int ada = berkasP[0] && GetFileAttributesExW(berkasP, GetFileExInfoStandard, &d) && !(d.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY); if (ada == adaP && (!ada || !CompareFileTime(&d.ftLastWriteTime, &waktuP))) return;
  static char isi[8193]; DWORD n = 0; isi[0] = 0; if (ada) { HANDLE f = CreateFileW(berkasP, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, 0, NULL); if (f == INVALID_HANDLE_VALUE) return; if (!ReadFile(f, isi, 8192, &n, NULL)) n = 0; CloseHandle(f); isi[n] = 0; waktuP = d.ftLastWriteTime; } adaP = ada; callS("pengaturan", isi); }
static void tick(void) {
  double now = qpc(), dt = now - tLast; if (dt < 0.004) return; double real = dt; { double maks = rate >= 4 ? 0.25 : 0.05; if (dt > maks) dt = maks; } tLast = now; { static double tp = 0; if (now - tp > 3) { tp = now; pengaturan(); } } POINT p; if (!GetCursorPos(&p)) return;
#ifdef CATAT
  extern int fastTest; extern void fault(void); fault(); if (fastTest || potret) { dt = real = 1 / 60.0; } if (tepiMode) { dt = real = tepiMode == 3 ? 1 / 60.0 : 1 / 30.0; double a = qpc() * 2.1; p.x = 683 + (int)(620 * sin(a)); p.y = 380 + (int)(330 * sin(a * 1.37)); pressed = 0; } if (potret) { p.x = 900; p.y = 300; pressed = 0; }
#endif
  // kartu grafis dimulai ulang (pembaruan driver, bangun dari tidur): pasang lagi bahan gambarnya
  if (glLost) { static double next = 0; static int tries = 0; if (now < next) return; next = now + 1; if (reGL()) { glLost = 0; tries = 0; call("regl", 0, NULL); } else if (++tries > 25) relaunch(); return; }
  // pengaman: kalau tombol sudah tidak ditekan, lepaskan Rona
  if (pressed) { int vk = GetSystemMetrics(SM_SWAPBUTTON) ? VK_RBUTTON : VK_LBUTTON; static double up0 = 0; if (!(GetAsyncKeyState(vk) & 0x8000)) { if (up0 == 0) up0 = now; if (now - up0 > 0.12) { pressed = 0; up0 = 0; if (GetCapture() == wPet) ReleaseCapture(); double a[4] = {1, p.x, p.y, 0}; call("mouse", 4, a); } } else up0 = 0; }
  POINT at = {ancX, ancY - 6}; if (pressed || !petS) at = p; HMONITOR mon = MonitorFromPoint(at, MONITOR_DEFAULTTONEAREST); MONITORINFOEXW mi; mi.cbSize = sizeof mi; if (GetMonitorInfoW(mon, (MONITORINFO*)&mi)) { area = mi.rcWork; monB = mi.rcMonitor.bottom; }
  { static double tm = -9; if (mon != monWas || now - tm > 5) { tm = now; monWas = mon; DEVMODEW dm = {0}; dm.dmSize = sizeof dm; int hz = 60; if (EnumDisplaySettingsW(mi.szDevice, ENUM_CURRENT_SETTINGS, &dm) && dm.dmDisplayFrequency >= 30) hz = dm.dmDisplayFrequency; int k = (int)(hz / 60.0 + 0.5); if (k < 1) k = 1; step60 = (double)k / hz; UINT dx = 0, dy = 0; if (dpiGet && dpiGet(mon, 0, &dx, &dy) == S_OK && dx && fabs(dx / 96.0 - DPI) > 0.01) { DPI = dx / 96.0; double a[1] = {DPI}; call("dpi", 1, a); } LASTINPUTINFO li = {sizeof li}; away = GetLastInputInfo(&li) && GetTickCount() - li.dwTime > 300000; SYSTEM_POWER_STATUS ps; if (GetSystemPowerStatus(&ps) && ps.BatteryLifePercent <= 100) sisaBaterai = ps.BatteryLifePercent; else sisaBaterai = 100; battery = GetSystemPowerStatus(&ps) ? (ps.ACLineStatus == 0 ? 1 : 0) + (ps.SystemStatusFlag == 1 ? 2 : 0) : 0; } }
  if (now - tScan > 0.12) { tScan = now; scan(); }
  if (now - tFull > 0.6) { tFull = now; int q = 0, hide = userHide; if (SHQueryUserNotificationState((void*)&q) == S_OK && (q == 2 || q == 3 || q == 4)) hide = 1; if (hide != hidden) { hidden = hide; showAll(!hide); } }
  if (now - tTop > 2.5 && !hidden && !menuOn) { tTop = now; UINT f = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER; SetWindowPos(wLay[2], HWND_TOPMOST, 0, 0, 0, 0, f); SetWindowPos(wPet, HWND_TOPMOST, 0, 0, 0, 0, f); SetWindowPos(wLay[1], HWND_TOPMOST, 0, 0, 0, 0, f); }
  { char *k = InterlockedExchangePointer((void *volatile *)&kabarBaru, NULL); if (k) { int n = (int)callS("kabar", k); LOG("kabar: %d pengingat\n", n); (void)n; free(k); } }
  // disembunyikan lewat menu: Rona tetap keluar kalau ada pengingat, lalu sembunyi lagi. Saat ada aplikasi layar penuh, dia menunggu sampai selesai.
  { static double td = 0; if (now - td > 1.5) { td = now; if (userHide || pulang) { int perlu = (int)call("perlu", 0, NULL); if (userHide && perlu) { userHide = 0; pulang = 1; tFull = 0; } else if (pulang && !perlu && !userHide) { pulang = 0; userHide = 1; tFull = 0; } } } }
  if (hidden) { rate = 0; return; } SYSTEMTIME st; GetLocalTime(&st); double t0 = qpc();
#ifdef CATAT
  if (potret) { st.wHour = 10; st.wMinute = 10; st.wSecond = 30; st.wMilliseconds = 0; nplat = 0; }
#endif
  double a[13] = {dt, p.x, p.y, area.left, area.top, area.right, area.bottom, st.wHour * 3600.0 + st.wMinute * 60.0 + st.wSecond + st.wMilliseconds / 1000.0, nplat, costNow * 1000, gpuMs, real, stepNow}; rate = (int)call("frame", 13, a); double el = qpc() - t0; costNow = el; cpuT += el; frames++; if (glStatus && frames % 15 == 0) { if (glStatus()) { LOG("kartu grafis dimulai ulang\n"); glLost = 1; } } if (frames % 60 == 0 && glGetError() == 0x0507) glLost = 1;
  if (frames == 20) tray(1);
#ifdef CATAT
  if (now - fpsT > 2) { JSValue g = JS_GetGlobalObject(cx), f = JS_GetPropertyStr(cx, g, "info"), r = JS_Call(cx, f, g, 0, NULL); const char *q = JS_ToCString(cx, r); PROCESS_MEMORY_COUNTERS_EX pm = {sizeof pm}; BOOL (WINAPI *gm)(HANDLE, void*, DWORD) = (void*)GetProcAddress(GetModuleHandleW(L"kernel32"), "K32GetProcessMemoryInfo"); if (gm) gm(GetCurrentProcess(), &pm, sizeof pm); JSMemoryUsage ju; JS_ComputeMemoryUsage(rt, &ju); static int total = 0; total += frames - 21; LOG("[%.0f] %.0f fps, %.1f ms/bingkai, gpu %.1f, jendela %d, %s, glerr %x | bingkai %d memori %.1f MB, js %.2f MB, gdi %d user %d\n", now - startT, (frames - 21) / (now - fpsT), cpuT / (frames > 21 ? frames - 21 : 1) * 1000, gpuMs, nplat, q ? q : "?", glGetError(), total, pm.PrivateUsage / 1048576.0, ju.memory_used_size / 1048576.0, (int)GetGuiResources(GetCurrentProcess(), 0), (int)GetGuiResources(GetCurrentProcess(), 1)); JS_FreeCString(cx, q); JS_FreeValue(cx, r); JS_FreeValue(cx, f); JS_FreeValue(cx, g); fpsT = now; frames = 21; cpuT = 0; }
#endif
}
#ifdef CATAT
// kesalahan yang sengaja dibuat, hanya ada di versi uji
int fastTest = 0; static char faultN[24]; static double faultAt = 4; static int faultOn = 0;
static double evLama = 3; static void ev(const char *c) { jsUntil = qpc() + evLama; JSValue r = JS_Eval(cx, c, strlen(c), "uji", 0); jsUntil = 0; if (JS_IsException(r)) report("uji"); JS_FreeValue(cx, r); }
static void simpan(int n) { wchar_t w[200]; wsprintfW(w, L"Z:\\tmp\\potret_%S_%04d.raw", faultN, n); FILE *f = _wfopen(w, L"wb"); if (f) { int h[2] = {petD.w, petD.h}; fwrite(h, 4, 2, f); fwrite(petD.px, 4, (size_t)petD.w * petD.h, f); fclose(f); } }
static void tepi(const char *apa, const uint32_t *p, int w, int h) { int a = 0, b = 0, l = 0, r = 0; for (int x = 0; x < w; x++) { b += p[x] >> 24 > 3; a += p[(size_t)(h - 1) * w + x] >> 24 > 3; } for (int y = 0; y < h; y++) { l += p[(size_t)y * w] >> 24 > 3; r += p[(size_t)y * w + w - 1] >> 24 > 3; } if (a + b + l + r) { if (tepiN++ < 25) { ev("globalThis.QQ=brain.act.n+' '+brain.act.t.toFixed(2)+' boneka '+brain.da.n+' husky '+brain.dog.act.n+' '+brain.dog.act.t.toFixed(2)+' kucing '+brain.cat.act.n+' '+brain.cat.act.t.toFixed(2)+' u '+brain.u.toFixed(0)+' '+brain.mode+'\\n'+(globalThis.HI||[]).join('\\n')"); JSValue g = JS_GetGlobalObject(cx), q = JS_GetPropertyStr(cx, g, "QQ"); const char *s = JS_ToCString(cx, q); { wchar_t w2[80]; wsprintfW(w2, L"Z:\\tmp\\potong_%d.raw", tepiN); FILE *f2 = _wfopen(w2, L"wb"); if (f2) { int hd[2] = {w, h}; fwrite(hd, 4, 2, f2); fwrite(p, 4, (size_t)w * h, f2); fclose(f2); } } LOG("TERPOTONG %s (sisi baris awal %d akhir %d kiri %d kanan %d) %d x %d saat %s\n", apa, b, a, l, r, w, h, s); JS_FreeCString(cx, s); JS_FreeValue(cx, q); JS_FreeValue(cx, g); } } }
void fault(void) { static int fr = 0; if (tepiMode) { static int k = -1, n = 0; if (fr == 0) ev("globalThis.HI=[];{const r=brain.r,x=r.extent;r.extent=function(){const e=x.call(r);HI.push([e.map(v=>+v.toFixed(3)).join(','),'H',(R.VIEW/2*brain.u).toFixed(1),'palang',brain.barPos.map(v=>v.toFixed(1)).join(','),'kepala',[12,13,14].map(i=>r.mats.dHead?r.mats.dHead[i].toFixed(1):'').join(','),'y',brain.y.toFixed(1),'str',(r.strTo?1:0),r.strMix.toFixed(2)].join(' '));if(HI.length>4)HI.shift();return e};const f=R.Area.prototype.fit;R.Area.prototype.fit=function(a,b,c,d,t){const q=f.call(this,a,b,c,d,t);if(HI.length)HI[HI.length-1]+=' | minta '+[a,b,c,d].map(v=>v.toFixed(0)).join(',')+' dapat '+q.join(',');return q}}");
  if (fr == 0) ev("globalThis.AA=Object.keys(R.ACT).filter(k=>!/diangkat|udara|rebutan|datang/.test(k));globalThis.NA=AA.length"); nolGL = tepiMode == 3 ? 0 : fr & 1; if (tepiMode == 3) ev(fr & 1 ? "brain.step=()=>{}" : "delete brain.step"); if (tepiMode == 2) { if (fr % 45 == 0) { char b[400]; snprintf(b, sizeof b, "{const k=%d;brain.pull=false;brain.queue=[];brain.mode='floor';brain.setGround();brain.resize([0.2,0.06,0.12,0.4,1][k%%5]);brain.x=300+(k*137)%%760;brain.dollGrab()}", fr / 45); ev(b); } if (fr % 45 == 30) ev("brain.dollRelease()"); if (++fr == 45 * (argSize > 0 ? argSize : 100)) { LOG("uji boneka ditarik selesai: %d bingkai, terpotong %d\n", fr, tepiN); PostQuitMessage(0); } return; } if (fr % (tepiMode == 3 ? 40 : 60) == 0) { if (k < 0) k = argSize - 1; k++; LOG("adegan %d\n", k); char b[800]; snprintf(b, sizeof b, "{const k=%d;brain.pull=false;brain.drag=null;brain.press=null;brain.queue=[];brain.mode='floor';brain.setGround();brain.resize([1,0.5,1.7,0.2][k%%4]);brain.x=683;if(k<NA)brain.setAct(AA[k],{react:1});else if(k<NA+6){brain.dollGrab()}else if(k<NA+10){brain.vx=(k%%2?1:-1)*2200;brain.vy=-1700;brain.mode='air';brain.spin=k%%3?6:0;brain.setAct('udara',{react:1})}else if(k<NA+40)brain.setAct('gerak',{id:(k*977)%%10000,react:1});else globalThis.SELESAI=1}", k); ev(b); if (tepiMode == 3) { ev("brain.resize(1);brain.px=brain.x;brain.py=brain.y"); lewati = 14; } JSValue g = JS_GetGlobalObject(cx), q = JS_GetPropertyStr(cx, g, "SELESAI"); if (JS_VALUE_GET_TAG(q) == JS_TAG_INT) { LOG("uji tepi selesai: %d adegan, %d bingkai, terpotong %d, kedip %d, beda terbesar %.1f\n", k, fr, tepiN, kedipN, terbesar); PostQuitMessage(0); } JS_FreeValue(cx, q); JS_FreeValue(cx, g); } fr++; return; } if (potret) { fr++; static const char *A[] = {"diam", "peluk", "campur", "gantian", "terbang", "amati", "pipet", "catat", "pesawat", "permen", "tidur", "kamuflase", "v_geol", "ingat", "h_dansa", "h_elus"}; if (fr == 1) { char b[96]; double q = argSize > 0 ? argSize / 100.0 : 1; snprintf(b, sizeof b, "brain.scale=%.2f;brain.scaleT.snap(%.2f)", q, q); ev(b); } int k = fr / 90, p = fr % 90; nolGL = p > 0 && p < 86; if (p == 1 && k < 16) { char b[120]; if (k == 13) ev("brain.ingatkan([{k:'',e:{judul:'Seminar proposal skripsi',jam:true,ulang:''},w:N.wall(),kind:'kini'}],true)"); snprintf(b, sizeof b, "brain.mode='floor';brain.setGround();brain.queue=[];brain.setAct('%s',{react:1});brain.mask=%d", A[k], k == 5); ev(b); } if (p == 0 && k <= 16) simpan(k); if (k == 16 && p == 1) { LOG("potret selesai, gambar per bingkai %d\n", gambarN / fr); PostQuitMessage(0); } return; } if (fastTest && fr == 0) ev("{const E=brain.r.E,f=E.render;let n=0;E.render=function(a,b){if(n++%10===0)f.call(this,a,b)}}"); if (fastTest && ++fr % 400 == 0) { int k = fr / 400 % 9; ev(k == 0 ? "brain.setAct(R.DUET[Math.floor(Math.random()*R.DUET.length)],{react:1})" : k == 1 ? "brain.feed()" : k == 2 ? "brain.dollPoke()" : k == 3 ? "brain.resize([0.06,0.2,0.4,0.8][Math.floor(Math.random()*4)])" : k == 4 ? "brain.toggleMask()" : k == 5 ? "brain.say('halo')" : k == 6 ? "brain.setAct('bersin')" : k == 7 ? "brain.poke('kepala')" : "brain.setAct('set')"); }
  if (!faultOn || qpc() - startT < faultAt) return; faultOn = 0; LOG("== uji: %s\n", faultN);
  if (!strcmp(faultN, "berkas")) { static char q[16384]; FILE *b = fopen("Z:/tmp/uji.js", "rb"); if (b) { q[fread(q, 1, sizeof q - 1, b)] = 0; fclose(b); ev(q); } return; }
  if (!strcmp(faultN, "bidang")) { ev("{brain.resize(1.6);for(let i=0;i<200;i++)brain.step(1/60);brain.fx=[];brain.bubble=null;brain.step=()=>{};const f=R.Area.prototype.fit;R.Area.prototype.fit=function(a,b,c,d,e){const p=()=>Math.floor(Math.random()*170);this.a=null;return f.call(this,a-p(),b-p(),c+p(),d+p(),e)}}"); return; }
  if (!strcmp(faultN, "fisika")) { // fisika versi C harus sama dengan versi JavaScript
    evLama = 90; ev("{const A=brain.r.ph,K=['P','V','O','T'],cp=()=>K.map(k=>A[k].slice()),put=(q)=>K.forEach((k,i)=>A[k].set(q[i]));let mx=0,at='',n=0;for(const act of ['lari','atap','salto','v_geol','h_dansa','terbang']){brain.mode='floor';brain.setGround();brain.setAct(act,{react:1});for(let i=0;i<24;i++){for(let e=0;e<4;e++)brain.step(1/60);const q=cp(),t=A.time,g=A.cg.slice();if(i%3===0)A.cg.set([Math.sin(i),Math.cos(i),.2]);A.step(1/60,4,2);const a=cp();put(q);A.time=t;A.stepJS(1/60,4,2);const b=cp();put(q);A.time=t;A.cg.set(g);n++;for(let k=0;k<2;k++)for(let j=0;j<a[k].length;j++){const d=Math.abs(a[k][j]-b[k][j]);if(!(d<=mx)){mx=d;at=act+' '+K[k]+' '+j}}}}globalThis.QQ='beda terbesar '+mx+' di '+at+', '+n+' langkah'}"); JSValue g = JS_GetGlobalObject(cx), q = JS_GetPropertyStr(cx, g, "QQ"); const char *s = JS_ToCString(cx, q); LOG("fisika C dan JavaScript: %s\n", s ? s : "?"); JS_FreeCString(cx, s); JS_FreeValue(cx, q); JS_FreeValue(cx, g); PostQuitMessage(0); return; }
  if (!strcmp(faultN, "intip")) { faultOn = 1; static double nx = 0; if (qpc() < nx) return; nx = qpc() + 6; ev("{const P=brain.h.platforms(),k=globalThis.KK=(globalThis.KK||0)+1,A=['intipJendela','parkour','intipJendela','turun','naikJendela','intipJendela','salto','atap','merosot'],n=A[k%A.length],p=P[k%Math.max(P.length,1)];if(p){brain.queue=[];brain.sp.roll.snap(0);brain.clipY=undefined;if(n!=='naikJendela'){brain.x=brain.px=(p.x0+p.x1)/2;brain.y=brain.py=p.y}brain.mode='floor';brain.setGround();brain.setAct(n,{react:1})}}"); return; }
  if (!strcmp(faultN, "js")) ev("brain.act={n:'tidakAda',t:0,k:0,dur:1}"); if (!strcmp(faultN, "nan")) ev("brain.x=NaN;for(const k in brain.sp)brain.sp[k].y=NaN;brain.r.ph.P.fill(NaN);brain.scale=NaN"); if (!strcmp(faultN, "loop")) ev("{const o=brain.step;brain.step=function(d){delete brain.step;for(;;){}}}"); if (!strcmp(faultN, "memori")) ev("{brain.step=function(d){delete brain.step;const a=[];for(;;)a.push(new Array(100000).fill(1.5))}}"); if (!strcmp(faultN, "dalam")) ev("{brain.step=function(d){delete brain.step;const f=(n)=>f(n+1)+1;f(0)}}");
  if (!strcmp(faultN, "terus")) ev("brain.step=function(d){throw new Error('uji galat terus')}"); if (!strcmp(faultN, "gl")) glLost = 1; if (!strcmp(faultN, "jatuh")) *(volatile int*)0 = 7; if (!strcmp(faultN, "macet")) Sleep(120000); }
#endif

static void teknis(void) { JSValue g = JS_GetGlobalObject(cx), f = JS_GetPropertyStr(cx, g, "teknis"), v = JS_Call(cx, f, g, 0, NULL); const char *q = JS_IsException(v) ? NULL : JS_ToCString(cx, v); static char a[1600]; static wchar_t w[1700]; snprintf(a, sizeof a, "Rona %d.%d\n%s: %s\nOpenGL: %s\n%s\n%s: %.1f ms, %s: %.1f ms\n%s: %d x %d, %.0f%%, %.0f Hz\n%s: %d", VERSI / 10, VERSI % 10, en ? "Graphics card" : "Kartu grafis", (const char*)glGetString(GL_RENDERER), (const char*)glGetString(GL_VERSION), q ? q : "", en ? "Work per frame, processor" : "Kerja per gambar, prosesor", costNow * 1000, en ? "graphics" : "kartu grafis", gpuMs, en ? "Screen" : "Layar", (int)(area.right - area.left), (int)(area.bottom - area.top), DPI * 100, 1 / step60, en ? "Restarts" : "Mulai ulang", bornN); if (q) JS_FreeCString(cx, q); JS_FreeValue(cx, v); JS_FreeValue(cx, f); JS_FreeValue(cx, g); MultiByteToWideChar(CP_UTF8, 0, a, -1, w, 1700); menuOn = 1; SetTimer(wCtl, 1, 16, NULL); MessageBoxW(wCtl, w, en ? L"Rona, technical info" : L"Rona, info teknis", MB_OK | MB_TOPMOST | MB_SETFOREGROUND); KillTimer(wCtl, 1); menuOn = 0; }
static void item(HMENU m, int on, int id, const wchar_t *t) { AppendMenuW(m, on ? MF_CHECKED : 0, id, t); }
static void menu(void) {
  int f = (int)call("flags", 0, NULL); en = f & 16 ? 1 : 0; HMENU m = CreatePopupMenu(), z = CreatePopupMenu(), b = CreatePopupMenu(), h = CreatePopupMenu(), r = CreatePopupMenu(), g = CreatePopupMenu(), k = CreatePopupMenu();
#define GARIS(x) AppendMenuW(x, MF_SEPARATOR, 0, NULL)
#define ANAK(x, y, t) AppendMenuW(x, MF_POPUP, (UINT_PTR)(y), t)
  item(m, 0, 1, T("Gerakan acak", "Random move")); item(m, 0, 12, T("Joget viral", "Viral dance")); item(m, 0, 17, T("Jelajah layar", "Explore the screen")); item(g, 0, 2, T("Satu set joget", "Dance set")); item(g, 0, 3, T("Percobaan lab", "Lab experiment")); item(g, 0, 10, T("Lihat jam", "Check the time")); item(g, f & 1, 5, T("Pakai kacamata lab", "Wear lab goggles")); ANAK(m, g, T("Lainnya", "More")); GARIS(m);
  item(m, 0, 11, T("Main sama boneka", "Play with puppet")); item(m, 0, 13, T("Main sama husky", "Play with husky")); item(m, 0, 41, T("Main sama kucing", "Play with the cat")); item(m, 0, 16, T("Lempar bola", "Throw a ball")); item(m, 0, 4, T("Kasih camilan", "Give a snack")); item(m, 0, 15, T("Kasih tulang", "Give a bone")); item(m, 0, 42, T("Kasih ikan", "Give a fish")); GARIS(m);
  { HMENU o = CreatePopupMenu(), e = CreatePopupMenu(); int kini = f >> 9 & 15, gr = f >> 13 & 3; static const wchar_t *KN[12][2] = {{L"Otomatis menurut tanggal", L"Automatic, by date"}, {L"Jas lab", L"Lab coat"}, {L"Natal", L"Christmas"}, {L"Tahun Baru", L"New Year"}, {L"Imlek", L"Lunar New Year"}, {L"Valentine", L"Valentine"}, {L"Lebaran", L"Eid"}, {L"Hari Kartini", L"Kartini Day"}, {L"17 Agustus", L"Independence Day"}, {L"Hari Batik", L"Batik Day"}, {L"Halloween", L"Halloween"}, {L"Ulang tahun", L"Birthday"}};
    for (int i = 0; i < 12; i++) { item(o, kini == i, 200 + i, KN[i][en]); if (i == 1) GARIS(o); } ANAK(m, o, T("Kostum", "Outfit"));
    item(e, gr == 0, 220, T("Otomatis: bebas waktu dicas, hemat waktu pakai baterai", "Automatic: free when plugged in, calmer on battery")); item(e, gr == 1, 221, T("Bebas", "Free")); item(e, gr == 2, 222, T("Sedang", "Balanced")); item(e, gr == 3, 223, T("Hemat", "Saver")); ANAK(m, e, T("Gerakan", "Movement")); }
  item(r, 0, 18, T("Lihat yang terdekat", "Show what is next")); item(r, 0, 60, T("Tambah atau ubah di web", "Add or edit on the web")); item(r, 0, 61, T("Baca ulang dari GitHub", "Read GitHub again")); item(r, !(f & 128), 19, T("Bunyi pengingat", "Reminder sound")); GARIS(r); AppendMenuW(r, MF_GRAYED, 0, jaringSt == 1 ? T("Tersambung ke GitHub", "Connected to GitHub") : jaringSt == 2 ? T("Belum tersambung ke GitHub", "Not connected to GitHub") : T("Menyambung ke GitHub...", "Connecting to GitHub...")); ANAK(m, r, T("Pengingat", "Reminders")); GARIS(m);
  item(k, !(f & 2), 6, T("Boneka mini", "Mini puppet")); item(k, !(f & 64), 14, T("Husky", "Husky")); item(k, !(f & 256), 40, T("Kucing putih", "White cat")); item(k, !(f & 8), 8, T("Balon ucapan", "Speech bubbles")); ANAK(m, k, T("Tampilkan", "Show")); item(z, 0, 100, T("Sekecil huruf 12 pt (16 px)", "Tiny, like 12 pt text (16 px)")); item(z, 0, 101, T("Kecil", "Small")); item(z, 0, 102, T("Sedang", "Medium")); item(z, 0, 103, T("Besar", "Large")); item(z, 0, 104, T("Setinggi layar", "As tall as the screen")); GARIS(z); AppendMenuW(z, MF_GRAYED, 0, T("Atau scroll di atas Rona", "Or scroll over Rona")); ANAK(m, z, T("Ukuran", "Size")); item(h, !(f & 32), 30, T("HD", "HD")); item(h, f & 32, 31, T("Hemat baterai", "Battery saver")); ANAK(m, h, T("Gambar", "Picture")); item(b, !en, 20, L"Indonesia"); item(b, en, 21, L"English"); ANAK(m, b, L"Bahasa / Language"); GARIS(m);
  item(m, f & 4, 7, T("Tidurkan", "Sleep")); item(m, 0, 9, T("Panggil ke kursor", "Call to the cursor")); item(m, 0, 50, userHide ? T("Tampilkan lagi", "Show again") : T("Sembunyikan", "Hide")); GARIS(m); if (adaP == 1) item(m, 0, 53, T("Ganti nama dan ulang tahun", "Change names and birthday")); item(m, 0, 52, T("Info teknis", "Technical info")); item(m, 0, 51, T("Tutup Rona", "Close Rona"));
  POINT p; GetCursorPos(&p); HWND prev = GetForegroundWindow(); menuOn = 1; SetTimer(wCtl, 1, 16, NULL); SetForegroundWindow(wCtl); int c = TrackPopupMenuEx(m, TPM_RETURNCMD | TPM_NONOTIFY | TPM_RIGHTBUTTON, p.x, p.y, wCtl, NULL); PostMessageW(wCtl, WM_NULL, 0, 0); KillTimer(wCtl, 1); menuOn = 0; if (prev && prev != wCtl) SetForegroundWindow(prev); DestroyMenu(m);
  if (c == 51) PostQuitMessage(0); else if (c == 52) teknis(); else if (c == 53) ShellExecuteW(NULL, L"open", berkasP, NULL, NULL, SW_SHOWNORMAL); else if (c == 50) { userHide = !userHide; pulang = 0; hidden = userHide; showAll(!hidden); } else if (c == 60) { InterlockedExchange64(&rajin, (LONG64)GetTickCount64() + 15 * 60000); SetEvent(evKabar); ShellExecuteW(NULL, L"open", HALAMAN, NULL, NULL, SW_SHOWNORMAL); } else if (c == 61) { SetEvent(evKabar); double a[1] = {61}; call("command", 1, a); } else if (c > 0) { if (userHide || pulang) { userHide = hidden = pulang = 0; showAll(1); } double a[1] = {c}; call("command", 1, a); if (c == 20 || c == 21) { en = c == 21; if (nid.cbSize) { lstrcpyW(nid.szTip, T("Rona, klik untuk menu", "Rona, click for the menu")); Shell_NotifyIconW(NIM_MODIFY, &nid); } } } }

static UINT wmTray;
static LRESULT CALLBACK proc(HWND h, UINT u, WPARAM w, LPARAM l) {
  if (h == wCtl && wmTray && u == wmTray) { nid.cbSize = 0; tray(1); return 0; }
  if (h == wPet && ready) { POINT p; GetCursorPos(&p); switch (u) {
    case WM_MOUSEACTIVATE: return MA_NOACTIVATE;
    case WM_LBUTTONDOWN: { pressed = 1; SetCapture(h); double a[4] = {0, p.x, p.y, 0}; call("mouse", 4, a); return 0; }
    case WM_LBUTTONUP: if (pressed) { pressed = 0; ReleaseCapture(); double a[4] = {1, p.x, p.y, 0}; call("mouse", 4, a); } return 0;
    case WM_CAPTURECHANGED: if (pressed && (HWND)l != h) { pressed = 0; double a[4] = {1, p.x, p.y, 0}; call("mouse", 4, a); } return 0;
    case WM_MOUSEWHEEL: { double a[4] = {2, p.x, p.y, GET_WHEEL_DELTA_WPARAM(w)}; call("mouse", 4, a); return 0; }
    case WM_RBUTTONUP: menu(); return 0;
    case WM_SETCURSOR: SetCursor(LoadCursorW(NULL, pressed ? (LPCWSTR)IDC_SIZEALL : (LPCWSTR)IDC_HAND)); return TRUE; } }
  if (h == wCtl) { if (u == WM_TIMER) { beat++; tick(); return 0; } if (u == WM_APP + 1) { if (LOWORD(l) == WM_LBUTTONUP || LOWORD(l) == WM_RBUTTONUP) menu(); return 0; } if (u == WM_APP + 2) { userHide = hidden = 0; showAll(1); double a[1] = {9}; call("command", 1, a); return 0; } if (u == WM_ENDSESSION || u == WM_CLOSE) { PostQuitMessage(0); return 0; } }
  return DefWindowProcW(h, u, w, l); }

static HWND wGL; static HGLRC glRC;
static int initGL(void) {
  static int reg = 0; if (!reg) { WNDCLASSW wc = {0}; wc.lpfnWndProc = DefWindowProcW; wc.hInstance = hin; wc.lpszClassName = L"RonaGL"; wc.style = CS_OWNDC; reg = RegisterClassW(&wc); } PIXELFORMATDESCRIPTOR pf = {sizeof pf, 1, PFD_DRAW_TO_WINDOW | PFD_SUPPORT_OPENGL, PFD_TYPE_RGBA, 32}; pf.cAlphaBits = 8;
  wGL = CreateWindowExW(0, L"RonaGL", L"", WS_POPUP, 0, 0, 8, 8, NULL, NULL, hin, NULL); if (!wGL) return 0; glDC = GetDC(wGL); int f = ChoosePixelFormat(glDC, &pf); if (!f || !SetPixelFormat(glDC, f, &pf)) return 0; HGLRC a = wglCreateContext(glDC); if (!a || !wglMakeCurrent(glDC, a)) return 0;
  HGLRC (WINAPI *mk)(HDC, HGLRC, const int*) = (void*)wglGetProcAddress("wglCreateContextAttribsARB"); if (!mk) return 0; const int at1[] = {0x2091, 3, 0x2092, 3, 0x9126, 1, 0x2094, 4, 0x8256, 0x8252, 0}, at2[] = {0x2091, 3, 0x2092, 3, 0x9126, 1, 0}; glRC = mk(glDC, 0, at1); int kuat = glRC != NULL; if (!glRC) glRC = mk(glDC, 0, at2); if (!glRC) return 0; wglMakeCurrent(glDC, glRC); wglDeleteContext(a); BOOL (WINAPI *si)(int) = (void*)wglGetProcAddress("wglSwapIntervalEXT"); if (si) si(0); if (!loadGL()) return 0;
  glStatus = NULL; if (kuat) { glStatus = (void*)wglGetProcAddress("glGetGraphicsResetStatusARB"); if (!glStatus) glStatus = (void*)wglGetProcAddress("glGetGraphicsResetStatus"); } GLint ms = 0; glGetIntegerv(0x8D57, &ms); samples = ms >= 4 ? 4 : ms; LOG("GL %s | %s | sampel %d | tahan gangguan %d\n", glGetString(GL_VERSION), glGetString(GL_RENDERER), samples, glStatus != NULL); return 1; }
static int reGL(void) { wglMakeCurrent(NULL, NULL); if (glRC) wglDeleteContext(glRC); glRC = NULL; if (wGL) { ReleaseDC(wGL, glDC); DestroyWindow(wGL); wGL = NULL; } glForget(); return initGL(); }

int WINAPI wWinMain(HINSTANCE hi, HINSTANCE pi, PWSTR cmd, int show) {
  hin = hi; startT = qpc(); SetErrorMode(SEM_FAILCRITICALERRORS | SEM_NOGPFAULTERRORBOX | SEM_NOOPENFILEERRORBOX); SetUnhandledExceptionFilter(onCrash); signal(SIGABRT, onAbort); { ULONG g = 48 * 1024; SetThreadStackGuarantee(&g); } SetPriorityClass(GetCurrentProcess(), BELOW_NORMAL_PRIORITY_CLASS); // aplikasi lain selalu didahulukan
  { const wchar_t *q = cmd ? wcsstr(cmd, L"/pulih") : NULL; int v[4] = {0, -1, 0, 0}; if (q) { q += 6; for (int i = 0; i < 4; i++) { while (*q == ' ') q++; v[i] = _wtoi(q); while (*q && *q != ' ') q++; } bornN = v[0]; bornX = v[1]; argSize = v[2]; bornF = v[3]; } else for (const wchar_t *p = cmd; p && *p; p++) if (*p >= '0' && *p <= '9') { argSize = _wtoi(p); break; } }
#ifdef CATAT
  { const wchar_t *q = cmd ? wcsstr(cmd, L"uji:") : NULL; if (q) { int i = 0; for (q += 4; *q && *q != ' ' && i < 23; q++) faultN[i++] = (char)*q; if (!strcmp(faultN, "cepat")) fastTest = 1; else if (!strncmp(faultN, "lokasi", 6)) swapOn = faultN[6] ? faultN[6] - '0' : 1; else if (!strncmp(faultN, "potret", 6)) { potret = 1; swapOn = faultN[6] ? faultN[6] - '0' : 0; } else if (!strcmp(faultN, "nol")) nolGL = 1; else if (!strcmp(faultN, "tepi")) tepiMode = 1; else if (!strcmp(faultN, "tepib")) tepiMode = 2; else if (!strcmp(faultN, "kedip")) tepiMode = 3; else faultOn = 1; argSize = fastTest ? 60 : _wtoi(cmd); } }
#endif

  HMODULE us = GetModuleHandleW(L"user32"); BOOL (WINAPI *dp)(HANDLE) = (void*)GetProcAddress(us, "SetProcessDpiAwarenessContext"); if (dp) dp((HANDLE)-4); else SetProcessDPIAware(); HMODULE dw = LoadLibraryW(L"dwmapi"); if (dw) dwmGet = (DwmGet)(void*)GetProcAddress(dw, "DwmGetWindowAttribute");
  { wchar_t n[1024]; DWORD k = GetModuleFileNameW(NULL, n, 1024); if (k && k < 1024) { CharLowerW(n); if (wcsstr(n, L"english")) en = 1; } if (cmd && wcsstr(cmd, L"/english")) en = 1; if (bornN) en = bornF & 16 ? 1 : 0; }
  // hanya satu Rona yang berjalan. Kalau yang sedang berjalan versi lama, dia diminta menutup diri dengan baik lalu versi ini menggantikannya
  HANDLE mx = NULL; for (int i = 0, minta = 0;; i++) { if (mx) { CloseHandle(mx); mx = NULL; } if (i) Sleep(100); mx = CreateMutexW(NULL, FALSE, L"Local\\RonaTemanDesktop"); if (!mx || GetLastError() != ERROR_ALREADY_EXISTS) break; HWND o = FindWindowW(L"RonaKendali", NULL); int v = o ? (int)(INT_PTR)GetPropW(o, L"RonaVersi") : 0; if (o && !bornN && v < VERSI) { if (!minta++) PostMessageW(o, WM_CLOSE, 0, 0); } else if (o && (!bornN || i >= 60)) { PostMessageW(o, WM_APP + 2, 0, 0); return 0; } if (i >= 90) return 0; }
  HDC sd = GetDC(NULL); DPI = GetDeviceCaps(sd, LOGPIXELSX) / 96.0; ReleaseDC(NULL, sd); SystemParametersInfoW(SPI_GETWORKAREA, 0, &area, 0); monB = GetSystemMetrics(SM_CYSCREEN); { HMODULE sh = LoadLibraryW(L"shcore"); if (sh) dpiGet = (DpiGet)(void*)GetProcAddress(sh, "GetDpiForMonitor"); } wmTray = RegisterWindowMessageW(L"TaskbarCreated");
  if (!initGL()) { MessageBoxW(NULL, T("Rona butuh OpenGL 3.3, tapi kartu grafis di komputer ini belum mendukungnya.\n\nCoba perbarui driver kartu grafis, lalu buka lagi.", "Rona needs OpenGL 3.3, which the graphics card in this computer does not support yet.\n\nTry updating the graphics driver, then open her again."), L"Rona", MB_ICONINFORMATION); return 1; }
  WNDCLASSW wc = {0}; wc.lpfnWndProc = proc; wc.hInstance = hi; wc.lpszClassName = L"RonaKendali"; wc.hIcon = LoadIconW(hi, MAKEINTRESOURCEW(1)); RegisterClassW(&wc); wCtl = CreateWindowExW(WS_EX_TOOLWINDOW, L"RonaKendali", L"Rona", WS_POPUP, 0, 0, 0, 0, NULL, NULL, hi, NULL); SetPropW(wCtl, L"RonaVersi", (HANDLE)(INT_PTR)VERSI);
  wc.lpszClassName = L"RonaLapis"; wc.hCursor = LoadCursorW(NULL, (LPCWSTR)IDC_HAND); RegisterClassW(&wc); DWORD ex = WS_EX_LAYERED | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE; wLay[2] = CreateWindowExW(ex | WS_EX_TRANSPARENT, L"RonaLapis", L"", WS_POPUP, 0, 0, 1, 1, NULL, NULL, hi, NULL); wPet = CreateWindowExW(ex, L"RonaLapis", L"Rona", WS_POPUP, 0, 0, 1, 1, NULL, NULL, hi, NULL); wLay[1] = CreateWindowExW(ex | WS_EX_TRANSPARENT, L"RonaLapis", L"", WS_POPUP, 0, 0, 1, 1, NULL, NULL, hi, NULL);
  face = plutovg_font_face_load_from_data(FONT, sizeof FONT, 0, NULL, NULL); rt = JS_NewRuntime(); JS_SetMaxStackSize(rt, 1 << 20); JS_SetMemoryLimit(rt, (size_t)224 << 20); JS_SetInterruptHandler(rt, onInterrupt, NULL); cx = JS_NewContext(rt); JSValue g = JS_GetGlobalObject(cx), N = JS_NewObject(cx), G = JS_NewObject(cx);
  for (size_t i = 0; i < sizeof GLF / sizeof *GLF; i++) JS_SetPropertyStr(cx, G, GLF[i].n, JS_NewCFunction(cx, GLF[i].f, GLF[i].n, GLF[i].a)); for (size_t i = 0; i < sizeof GLC / sizeof *GLC; i++) JS_SetPropertyStr(cx, G, GLC[i].n, JS_NewInt32(cx, GLC[i].x)); for (size_t i = 0; i < sizeof NF / sizeof *NF; i++) JS_SetPropertyStr(cx, N, NF[i].n, JS_NewCFunction(cx, NF[i].f, NF[i].n, NF[i].a)); JS_SetPropertyStr(cx, N, "gl", G); JS_SetPropertyStr(cx, g, "N", N); JS_FreeValue(cx, g);
  #ifdef CATAT
  if (potret) { const char *b = "{let s=12345;Math.random=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}"; JS_FreeValue(cx, JS_Eval(cx, b, strlen(b), "benih", 0)); }
#endif
  double t0 = qpc(); JSValue r = JS_Eval(cx, APPJS, sizeof APPJS - 1, "rona.js", JS_EVAL_TYPE_GLOBAL); if (JS_IsException(r)) { report("mulai"); if (bornN) return 1; relaunch(); } JS_FreeValue(cx, r); LOG("siap dalam %.0f ms\n", (qpc() - t0) * 1000);
  ready = 1; { DWORD k = GetModuleFileNameW(NULL, berkasP, 1024); wchar_t *q = k && k < 1024 ? wcsrchr(berkasP, L'\\') : NULL; if (q) lstrcpyW(q + 1, L"Pengaturan Rona.txt"); else berkasP[0] = 0; } pengaturan(); tLast = fpsT = qpc(); evKabar = CreateEventW(NULL, FALSE, FALSE, NULL); { HANDLE th = CreateThread(NULL, 0, jaring, NULL, 0, NULL); if (th) CloseHandle(th); } { HANDLE th = CreateThread(NULL, 0, watchdog, NULL, 0, NULL); if (th) CloseHandle(th); } scan(); tick(); ShowWindow(wPet, SW_SHOWNOACTIVATE); HANDLE tm = CreateWaitableTimerExW(NULL, NULL, 2, 0x1F0003); if (!tm) { HMODULE wm = LoadLibraryW(L"winmm"); UINT (WINAPI *tb)(UINT) = wm ? (void*)GetProcAddress(wm, "timeBeginPeriod") : NULL; if (tb) tb(1); tm = CreateWaitableTimerW(NULL, FALSE, NULL); } /* Windows lama: minta pewaktu yang teliti */ MSG ms; double next = qpc();
  for (;;) { beat++; while (PeekMessageW(&ms, NULL, 0, 0, PM_REMOVE)) { if (ms.message == WM_QUIT) goto end; TranslateMessage(&ms); DispatchMessageW(&ms); } double now = qpc(); stepNow = pressed ? step60 : rate == 5 ? step60 * 6 : rate == 4 ? step60 * 4 : rate == 0 || rate == 3 || (battery & 2) || away ? step60 * 2 : rate == 1 && battery ? step60 * 2 : step60;
#ifdef CATAT
    if (fastTest || potret || tepiMode) { tick(); continue; }
#endif
    double step = hidden ? 0.25 : stepNow; if (now >= next) { tick(); next += step; if (next < qpc()) next = qpc() + 0.001; } double wait = next - qpc(); if (wait > 0) { LARGE_INTEGER d; d.QuadPart = -(LONGLONG)(wait * 1e7); SetWaitableTimer(tm, &d, 0, NULL, NULL, FALSE); MsgWaitForMultipleObjectsEx(1, &tm, 500, QS_ALLINPUT, MWMO_INPUTAVAILABLE); } }
end: tray(0); showAll(0); return 0; }
