// Inti Rona untuk Android: mesin JavaScript, OpenGL ES 3.0, kanvas 2D, dan fisika. Tidak tahu apa-apa soal Android;
// jendela, layar, dan bunyi diminta lewat layar.h, jadi berkas yang sama bisa diuji di komputer biasa (lihat uji/).
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <time.h>
#include <GLES3/gl3.h>
#include "quickjs.h"
#include "plutovg.h"
#include "layar.h"

static JSRuntime *rt; static JSContext *cx; static double jsUntil = 0; static int samples = 4;
char inti_galat[1200] = ""; int inti_pulih = 0; // galat terakhir dan jumlah pemulihan, untuk info teknis
double inti_jam(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec + t.tv_nsec / 1e9; }

// ------------------------------------------------------------------ alat bantu JS
#define FN(name) static JSValue name(JSContext *c, JSValueConst self, int argc, JSValueConst *v)
static double num(JSValueConst v) { double d = 0; int t = JS_VALUE_GET_TAG(v); if (t == JS_TAG_INT) return JS_VALUE_GET_INT(v); if (JS_TAG_IS_FLOAT64(t)) return JS_VALUE_GET_FLOAT64(v); JS_ToFloat64(cx, &d, v); return d; }
#define F(i) ((float)num(v[i]))
#define I(i) ((int)num(v[i]))
static void *ta(JSValueConst v, size_t *bytes) { size_t off = 0, len = 0, bpe = 0, sz = 0; JSValue b = JS_GetTypedArrayBuffer(cx, v, &off, &len, &bpe); if (JS_IsException(b)) { JS_FreeValue(cx, JS_GetException(cx)); return NULL; } uint8_t *p = JS_GetArrayBuffer(cx, &sz, b); JS_FreeValue(cx, b); if (bytes) *bytes = len; return p ? p + off : NULL; }
static int floats(JSValueConst v, float *o, int n) { for (int i = 0; i < n; i++) { JSValue e = JS_GetPropertyUint32(cx, v, i); o[i] = (float)num(e); JS_FreeValue(cx, e); } return n; }
static void report(const char *where) {
  JSValue e = JS_GetException(cx); const char *m = JS_ToCString(cx, e); JSValue st = JS_GetPropertyStr(cx, e, "stack"); const char *t = JS_ToCString(cx, st);
  snprintf(inti_galat, sizeof inti_galat, "%s: %s\n%s", where, m ? m : "?", t ? t : ""); layar_catat(inti_galat);
  if (m) JS_FreeCString(cx, m); if (t) JS_FreeCString(cx, t); JS_FreeValue(cx, st); JS_FreeValue(cx, e); if (JS_HasException(cx)) JS_FreeValue(cx, JS_GetException(cx)); }

// Nomor pengaturan dari kartu grafis dimulai dari 0, dan di JavaScript 0 dianggap "tidak ada". Digeser satu supaya tidak ada yang terlewat.
#define GESER 1
// ------------------------------------------------------------------ pengikat GL (bagian WebGL2 yang dipakai)
FN(g_createTexture) { GLuint t; glGenTextures(1, &t); return JS_NewInt32(c, t); }
FN(g_bindTexture) { glBindTexture(I(0), JS_IsNull(v[1]) ? 0 : I(1)); return JS_UNDEFINED; }
FN(g_texImage2D) { glTexImage2D(I(0), I(1), I(2), I(3), I(4), I(5), I(6), I(7), NULL); return JS_UNDEFINED; }
FN(g_texSubImage2D) { glTexSubImage2D(I(0), I(1), I(2), I(3), I(4), I(5), I(6), I(7), ta(v[8], NULL)); return JS_UNDEFINED; }
FN(g_texParameteri) { glTexParameteri(I(0), I(1), I(2)); return JS_UNDEFINED; }
FN(g_createFramebuffer) { GLuint t; glGenFramebuffers(1, &t); return JS_NewInt32(c, t); }
FN(g_bindFramebuffer) { glBindFramebuffer(I(0), JS_IsNull(v[1]) || JS_IsUndefined(v[1]) ? 0 : I(1)); return JS_UNDEFINED; }
FN(g_framebufferTexture2D) { glFramebufferTexture2D(I(0), I(1), I(2), I(3), I(4)); if (I(1) == GL_DEPTH_ATTACHMENT) { GLenum no = GL_NONE; glDrawBuffers(1, &no); glReadBuffer(GL_NONE); } return JS_UNDEFINED; }
FN(g_createShader) { return JS_NewInt32(c, glCreateShader(I(0))); }
FN(g_shaderSource) { const char *s = JS_ToCString(c, v[1]); const GLchar *src = s; glShaderSource(I(0), 1, &src, NULL); JS_FreeCString(c, s); return JS_UNDEFINED; }
FN(g_compileShader) { glCompileShader(I(0)); return JS_UNDEFINED; }
FN(g_getShaderParameter) { GLint r = 0; glGetShaderiv(I(0), I(1), &r); return JS_NewBool(c, r); }
FN(g_getShaderInfoLog) { char b[2000] = ""; glGetShaderInfoLog(I(0), sizeof b, NULL, b); return JS_NewString(c, b); }
FN(g_createProgram) { return JS_NewInt32(c, glCreateProgram()); }
FN(g_attachShader) { glAttachShader(I(0), I(1)); return JS_UNDEFINED; }
FN(g_linkProgram) { glLinkProgram(I(0)); return JS_UNDEFINED; }
FN(g_getProgramParameter) { GLint r = 0; glGetProgramiv(I(0), I(1), &r); return JS_NewBool(c, r); }
FN(g_getProgramInfoLog) { char b[2000] = ""; glGetProgramInfoLog(I(0), sizeof b, NULL, b); return JS_NewString(c, b); }
FN(g_useProgram) { glUseProgram(I(0)); return JS_UNDEFINED; }
FN(g_getUniformLocation) { const char *s = JS_ToCString(c, v[1]); GLint l = glGetUniformLocation(I(0), s); JS_FreeCString(c, s); return l < 0 ? JS_NULL : JS_NewInt32(c, l + GESER); }
#define LOC (I(0) - GESER)
#define ADA if (JS_IsUndefined(v[0]) || JS_IsNull(v[0])) return JS_UNDEFINED
FN(g_createVertexArray) { GLuint t; glGenVertexArrays(1, &t); return JS_NewInt32(c, t); }
FN(g_bindVertexArray) { glBindVertexArray(JS_IsNull(v[0]) ? 0 : I(0)); return JS_UNDEFINED; }
FN(g_createBuffer) { GLuint t; glGenBuffers(1, &t); return JS_NewInt32(c, t); }
FN(g_bindBuffer) { glBindBuffer(I(0), I(1)); return JS_UNDEFINED; }
FN(g_bufferData) { size_t n = 0; void *p = ta(v[1], &n); glBufferData(I(0), n, p, I(2)); return JS_UNDEFINED; }
FN(g_enableVertexAttribArray) { glEnableVertexAttribArray(I(0)); return JS_UNDEFINED; }
FN(g_vertexAttribPointer) { glVertexAttribPointer(I(0), I(1), I(2), JS_ToBool(c, v[3]), I(4), (void*)(intptr_t)I(5)); return JS_UNDEFINED; }
FN(g_activeTexture) { glActiveTexture(I(0)); return JS_UNDEFINED; }
FN(g_uniformMatrix4fv) { ADA; float m[16]; floats(v[2], m, 16); glUniformMatrix4fv(LOC, 1, 0, m); return JS_UNDEFINED; }
FN(g_uniform3fv) { ADA; float m[3]; floats(v[1], m, 3); glUniform3fv(LOC, 1, m); return JS_UNDEFINED; }
FN(g_uniform4fv) { ADA; float m[4]; floats(v[1], m, 4); glUniform4fv(LOC, 1, m); return JS_UNDEFINED; }
FN(g_uniform4iv) { ADA; float m[4]; floats(v[1], m, 4); GLint k[4] = {(int)m[0], (int)m[1], (int)m[2], (int)m[3]}; glUniform4iv(LOC, 1, k); return JS_UNDEFINED; }
FN(g_uniform1f) { ADA; glUniform1f(LOC, F(1)); return JS_UNDEFINED; }
FN(g_uniform1i) { ADA; glUniform1i(LOC, I(1)); return JS_UNDEFINED; }
FN(g_uniform4f) { ADA; glUniform4f(LOC, F(1), F(2), F(3), F(4)); return JS_UNDEFINED; }
#ifdef UJI
int inti_tanpaGambar = 0; // hanya di alat uji: hitung semuanya tapi jangan menggambar
#else
#define inti_tanpaGambar 0
#endif
FN(g_drawElements) { if (!inti_tanpaGambar) glDrawElements(I(0), I(1), I(2), (void*)(intptr_t)I(3)); return JS_UNDEFINED; }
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

// ------------------------------------------------------------------ bidang gambar
// Setiap kelompok (0 = Rona dan bonekanya, 1 = husky yang sedang jauh) digambar ke bingkai sendiri, dirapikan, lalu menjadi "lembar".
// Lembar 0 dan 1 = gambar 3D, 2 = ucapan Rona, 3 = ucapan husky, 4 = camilan. Lembar ditempel ke satu jendela atau lebih.
typedef struct { GLuint ms, col, dep, rs, tex; int w, h, n; } Bingkai; static Bingkai bk[2];
typedef struct { GLuint tex; int tw, th, x, y, w, h, balik; } Lembar; static Lembar lb[5];
static GLuint qp, qv, qb; static GLint quR, quT, quD, quF; static int faceFirst = 1;
static void lupakan(void) { memset(bk, 0, sizeof bk); memset(lb, 0, sizeof lb); qp = qv = qb = 0; faceFirst = 1; }
static GLenum pasang(Bingkai *b, int w, int h, int ms) {
  glBindRenderbuffer(GL_RENDERBUFFER, b->col); glRenderbufferStorageMultisample(GL_RENDERBUFFER, ms, GL_RGBA8, w, h);
  glBindRenderbuffer(GL_RENDERBUFFER, b->dep); glRenderbufferStorageMultisample(GL_RENDERBUFFER, ms, GL_DEPTH_COMPONENT24, w, h);
  glBindFramebuffer(GL_FRAMEBUFFER, b->ms); glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_RENDERBUFFER, b->col); glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_RENDERBUFFER, b->dep);
  GLenum st = glCheckFramebufferStatus(GL_FRAMEBUFFER);
  glActiveTexture(GL_TEXTURE3); glBindTexture(GL_TEXTURE_2D, b->tex); glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, w, h, 0, GL_RGBA, GL_UNSIGNED_BYTE, NULL);
  glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
  glBindFramebuffer(GL_FRAMEBUFFER, b->rs); glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, b->tex, 0); GLenum s2 = glCheckFramebufferStatus(GL_FRAMEBUFFER); glActiveTexture(GL_TEXTURE0);
  return st == GL_FRAMEBUFFER_COMPLETE ? s2 : st; }
// target(kelompok, lebar, tinggi, sampel): bingkai tujuan mesin gambar
FN(n_target) { Bingkai *b = &bk[I(0)]; int w = I(1), h = I(2), ms = I(3); if (ms > samples) ms = samples;
  if (w != b->w || h != b->h || ms != b->n) { if (!b->ms) { glGenFramebuffers(1, &b->ms); glGenRenderbuffers(1, &b->col); glGenRenderbuffers(1, &b->dep); glGenFramebuffers(1, &b->rs); glGenTextures(1, &b->tex); }
    b->w = w; b->h = h; b->n = ms; GLenum st = pasang(b, w, h, ms); if (st != GL_FRAMEBUFFER_COMPLETE) { char t[120]; snprintf(t, sizeof t, "bingkai tidak lengkap %x (%d x %d, sampel %d), tanpa penghalus tepi", st, w, h, ms); layar_catat(t); samples = 0; pasang(b, w, h, 0); } }
  return JS_NewInt32(c, b->ms); }
// rapikan(kelompok, x, y, lebar, tinggi): hasilnya menjadi lembar di letak itu (piksel layar)
FN(n_rapikan) { int k = I(0); Bingkai *b = &bk[k]; GLenum buang[2] = {GL_COLOR_ATTACHMENT0, GL_DEPTH_ATTACHMENT}; glBindFramebuffer(GL_READ_FRAMEBUFFER, b->ms); glBindFramebuffer(GL_DRAW_FRAMEBUFFER, b->rs); glDisable(GL_SCISSOR_TEST);
  glBlitFramebuffer(0, 0, b->w, b->h, 0, 0, b->w, b->h, GL_COLOR_BUFFER_BIT, GL_NEAREST); glInvalidateFramebuffer(GL_READ_FRAMEBUFFER, 2, buang);
  lb[k] = (Lembar){b->tex, b->w, b->h, I(1), I(2), I(3), I(4), 1}; return JS_UNDEFINED; }
static int siapQuad(void) {
  if (qp) return 1; static const char *V = "#version 300 es\nlayout(location=0) in vec2 p; uniform vec4 uR; uniform float uF; out vec2 t; void main(){ t = vec2(p.x, uF > .5 ? 1. - p.y : p.y); gl_Position = vec4(mix(uR.xy, uR.zw, p), 0., 1.); }",
    *G = "#version 300 es\nprecision highp float; uniform sampler2D uT; uniform float uD; in vec2 t; out vec4 o;\n// uD > 0: dua jendela sedang menampilkan gambar yang sama. Masing-masing dibuat lebih tipis supaya jumlahnya tepat sama dengan satu. Nilainya = beningnya jendela (1 = padat)\nvoid main(){ vec4 c = texture(uT, t); if (uD > 0.) { float a = (1. - sqrt(max(1. - c.a*uD, 0.)))/uD; c = c.a > .002 ? vec4(c.rgb*(a/c.a), a) : vec4(0.); } o = c; }";
  GLuint v = glCreateShader(GL_VERTEX_SHADER), f = glCreateShader(GL_FRAGMENT_SHADER); glShaderSource(v, 1, &V, NULL); glCompileShader(v); glShaderSource(f, 1, &G, NULL); glCompileShader(f); qp = glCreateProgram(); glAttachShader(qp, v); glAttachShader(qp, f); glLinkProgram(qp); GLint ok = 0; glGetProgramiv(qp, GL_LINK_STATUS, &ok); glDeleteShader(v); glDeleteShader(f);
  if (!ok) { char b[600] = ""; glGetProgramInfoLog(qp, sizeof b, NULL, b); layar_catat(b); glDeleteProgram(qp); qp = 0; return 0; }
  quR = glGetUniformLocation(qp, "uR"); quT = glGetUniformLocation(qp, "uT"); quD = glGetUniformLocation(qp, "uD"); quF = glGetUniformLocation(qp, "uF"); static const float P[8] = {0, 0, 1, 0, 0, 1, 1, 1}; glGenVertexArrays(1, &qv); glBindVertexArray(qv); glGenBuffers(1, &qb); glBindBuffer(GL_ARRAY_BUFFER, qb); glBufferData(GL_ARRAY_BUFFER, sizeof P, P, GL_STATIC_DRAW); glEnableVertexAttribArray(0); glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, 0, 0); glBindVertexArray(0); return 1; }
// tempel(jendela, lembar, dobel): menggambar lembar-lembar itu (satu bit per lembar) ke jendela lalu mengirimnya. dobel = lembar yang sedang tampil juga di jendela lain. lembar 0 = jendela dikosongkan
#ifdef UJI
void uji_isi(int i, int m);
#else
#define uji_isi(i, m)
#endif
static float beningnya = 1.f; // bening(nilai): jendela-jendelanya sedang dibuat tembus pandang sekian
FN(n_bening) { double q = num(v[0]); if (q > 0.05 && q <= 1) beningnya = (float)q; return JS_UNDEFINED; }
FN(n_tempel) { int j = I(0), bit = I(1), dob = I(2), r[4]; uji_isi(j, bit); if (layar_siap(j, r) != 2 || !layar_mulai(j)) return JS_FALSE; glDisable(GL_SCISSOR_TEST); glDisable(GL_DEPTH_TEST); glDisable(GL_CULL_FACE); glDisable(GL_SAMPLE_ALPHA_TO_COVERAGE); glColorMask(1, 1, 1, 1); glViewport(0, 0, r[2], r[3]); glClearColor(0, 0, 0, 0); glClear(GL_COLOR_BUFFER_BIT);
  if (bit && siapQuad()) { glUseProgram(qp); glBindVertexArray(qv); glEnable(GL_BLEND); glBlendFunc(GL_ONE, GL_ONE_MINUS_SRC_ALPHA); glUniform1i(quT, 3); glActiveTexture(GL_TEXTURE3);
    for (int i = 0; i < 5; i++) { Lembar *l = &lb[i]; if (!(bit >> i & 1) || !l->tex) continue; glUniform1f(quD, dob >> i & 1 ? beningnya : 0.f); float x0 = l->x - r[0], y0 = l->y - r[1], x1 = x0 + l->w, y1 = y0 + l->h; glUniform4f(quR, x0 / r[2] * 2 - 1, 1 - y1 / r[3] * 2, x1 / r[2] * 2 - 1, 1 - y0 / r[3] * 2); glUniform1f(quF, l->balik ? 0.f : 1.f); glBindTexture(GL_TEXTURE_2D, l->tex); glDrawArrays(GL_TRIANGLE_STRIP, 0, 4); }
    glBindTexture(GL_TEXTURE_2D, 0); glActiveTexture(GL_TEXTURE0); glBindVertexArray(0); glDisable(GL_BLEND); }
  layar_selesai(j); return JS_TRUE; }

// ------------------------------------------------------------------ kanvas 2D
typedef struct { int left, top, right, bottom; } RECT;
typedef struct { plutovg_surface_t *s; plutovg_canvas_t *c; plutovg_matrix_t m, st[48]; int sp, w, h; float d0, d1, d2, d3; RECT was; } C2; static C2 c2s[6]; /* 1 ucapan, 2 camilan, 3 wajah, 4 papan pengingat, 5 ucapan husky */ static plutovg_font_face_t *face;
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
// Huruf utama hanya punya huruf Latin. Huruf Yunani, tanda hitung, dan pangkat diambil dari huruf kedua; yang tidak ada di keduanya dilewati, jadi tidak pernah muncul kotak kosong
static plutovg_font_face_t *face2; static uint8_t punya[2][8192];
static unsigned dua(const uint8_t *p) { return (unsigned)p[0] << 8 | p[1]; }
static void daftarHuruf(const uint8_t *d, size_t n, uint8_t *ada) { memset(ada, 0, 8192); if (n < 12) return; size_t c = 0; for (unsigned i = 0, k = dua(d + 4); i < k && 12 + i * 16 + 16 <= n; i++) if (!memcmp(d + 12 + i * 16, "cmap", 4)) c = (size_t)dua(d + 20 + i * 16) << 16 | dua(d + 22 + i * 16); if (!c || c + 4 > n) return;
  for (unsigned i = 0, k = dua(d + c + 2); i < k && c + 12 + i * 8 <= n; i++) { size_t t = c + ((size_t)dua(d + c + 8 + i * 8) << 16 | dua(d + c + 10 + i * 8)); if (t + 16 > n || dua(d + t) != 4) continue; unsigned s2 = dua(d + t + 6); const uint8_t *e = d + t + 14, *a = e + s2 + 2, *b = a + s2, *o = b + s2; if ((size_t)(o - d) + s2 > n) return;
    for (unsigned q = 0; q < s2; q += 2) { unsigned z = dua(e + q), w = dua(a + q), dl = dua(b + q), ro = dua(o + q); for (unsigned x = w; x <= z && x < 65535; x++) { unsigned g; if (ro) { const uint8_t *p = o + q + ro + (x - w) * 2; if (p + 2 > d + n) continue; g = dua(p); if (g) g = (g + dl) & 65535; } else g = (x + dl) & 65535; if (g) ada[x >> 3] |= (uint8_t)(1 << (x & 7)); } } return; } }
static int adaDi(int i, unsigned cp) { return cp < 65536 && punya[i][cp >> 3] >> (cp & 7) & 1; }
static float textw(float sz, const char *s, plutovg_path_t *into, const plutovg_matrix_t *m) { float x = 0; plutovg_text_iterator_t it; plutovg_text_iterator_init(&it, s, -1, PLUTOVG_TEXT_ENCODING_UTF8); while (plutovg_text_iterator_has_next(&it)) { plutovg_codepoint_t cp = plutovg_text_iterator_next(&it); int k2 = !adaDi(0, cp); if (k2 && (!face2 || !adaDi(1, cp))) continue; plutovg_path_t *p = plutovg_path_create(); float a = k2 ? plutovg_font_face_get_glyph_path(face2, sz * 0.84f, x, 0, cp, p) : plutovg_font_face_get_glyph_path(face, sz, x, 0, cp, p); if (into) plutovg_path_add_path(into, p, m); plutovg_path_destroy(p); x += a; } return x; }
FN(n_c2measure) { const char *s = JS_ToCString(c, v[1]); float w = textw(F(0), s, NULL, NULL); JS_FreeCString(c, s); return JS_NewFloat64(c, w); }
FN(n_c2text) { C2H; const char *s = JS_ToCString(c, v[2]); plutovg_matrix_t m = k->m; float x = F(3), y = F(4); m.e = k->m.a * x + k->m.c * y + k->m.e; m.f = k->m.b * x + k->m.d * y + k->m.f; plutovg_canvas_new_path(k->c); textw(F(1), s, plutovg_canvas_get_path(k->c), &m); JS_FreeCString(c, s); return JS_UNDEFINED; }
// PlutoVG menyimpan warna sebagai biru, hijau, merah; kartu grafis disuruh menukarnya waktu membaca
static void tukarWarna(void) { glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_SWIZZLE_R, GL_BLUE); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_SWIZZLE_B, GL_RED); }
static void unggah(C2 *k, int baru) { glPixelStorei(GL_UNPACK_ALIGNMENT, 4); void *p = plutovg_surface_get_data(k->s); if (baru) { glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, k->w, k->h, 0, GL_RGBA, GL_UNSIGNED_BYTE, p); tukarWarna(); } else glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, k->w, k->h, GL_RGBA, GL_UNSIGNED_BYTE, p); }
static void halus(int mip) { glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, mip ? GL_LINEAR_MIPMAP_LINEAR : GL_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE); }
FN(n_faceTex) { C2 *k = &c2s[I(1)]; static int fw = 0; int first = faceFirst || fw != k->w; fw = k->w; glActiveTexture(GL_TEXTURE1); glBindTexture(GL_TEXTURE_2D, I(0)); unggah(k, first); glGenerateMipmap(GL_TEXTURE_2D); if (first) { halus(1); faceFirst = 0; } return JS_UNDEFINED; }
// kanvas tulisan papan pengingat (tekstur keempat)
FN(n_signNew) { c2make(&c2s[4], NULL, I(0), I(1)); return JS_NewInt32(c, 4); }
FN(n_signTex) { glActiveTexture(GL_TEXTURE4); glBindTexture(GL_TEXTURE_2D, I(0)); unggah(&c2s[4], 1); glGenerateMipmap(GL_TEXTURE_2D); halus(1); glActiveTexture(GL_TEXTURE0); return JS_UNDEFINED; }
// lapis(kanvas, lebar, tinggi): siapkan kanvas 2D; lapisTex(kanvas, lembar, x, y): hasilnya menjadi lembar di letak itu
FN(n_lapis) { int i = I(0), w = I(1), h = I(2); if (!c2s[i].c || c2s[i].w != w || c2s[i].h != h) c2make(&c2s[i], NULL, w, h); return JS_NewBool(c, c2s[i].c != NULL); }
FN(n_lapisTex) { C2 *k = &c2s[I(0)]; Lembar *l = &lb[I(1)]; if (!k->c) return JS_UNDEFINED; int baru = !l->tex; if (baru) { GLuint t; glGenTextures(1, &t); l->tex = t; } glActiveTexture(GL_TEXTURE3); glBindTexture(GL_TEXTURE_2D, l->tex); baru |= l->tw != k->w || l->th != k->h; unggah(k, baru); if (baru) halus(0); glBindTexture(GL_TEXTURE_2D, 0); glActiveTexture(GL_TEXTURE0); l->tw = l->w = k->w; l->th = l->h = k->h; l->x = I(2); l->y = I(3); l->balik = 0; return JS_UNDEFINED; }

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
// jarak terjauh yang ditempuh titik mana pun sejak panggilan sebelumnya: (letak kini, letak dulu, periksa tiap berapa titik). Satu titik = 4 angka
FN(n_jauh) { size_t na = 0, nb = 0; float *a = ta(v[0], &na), *b = ta(v[1], &nb), m = 0; int s = I(2) * 4, n = (int)((na < nb ? na : nb) / 4); if (s < 4) s = 4; for (int i = 0; i + 2 < n; i += s) { float x = a[i] - b[i], y = a[i + 1] - b[i + 1], z = a[i + 2] - b[i + 2], d = x * x + y * y + z * z; if (d > m && d < 1e6f) m = d; b[i] = a[i]; b[i + 1] = a[i + 1]; b[i + 2] = a[i + 2]; } return JS_NewFloat64(c, sqrtf(m)); }
// laju titik fisika tercepat, dari larik kecepatan (tiga angka tiap titik)
FN(n_cepat) { size_t nb = 0; float *a = ta(v[0], &nb), m = 0; int n = (int)(nb / 4); for (int i = 0; i + 2 < n; i += 3) { float d = a[i] * a[i] + a[i + 1] * a[i + 1] + a[i + 2] * a[i + 2]; if (d > m) m = d; } return JS_NewFloat64(c, sqrtf(m)); }
FN(n_rows) { size_t nb; float *P = ta(v[0], NULL), *N = ta(v[1], NULL); int NW = I(2), *sp = ta(v[3], &nb), n = (int)(nb / 4); for (int s = 0; s < n; s += 3) { float *o = N + sp[s] * NW * 4, *p = P + sp[s + 1] * 3; for (int i = 0; i < sp[s + 2]; i++, o += 4, p += 3) { o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; o[3] = 1; } } return JS_UNDEFINED; }

FN(n_extent) { float *P = ta(v[0], NULL), m[16], *e = ta(v[4], NULL); size_t nb = 0; int *id = ta(v[1], &nb); floats(v[2], m, 16); float r = F(3), x0 = e[0], y0 = e[1], x1 = e[2], y1 = e[3]; for (size_t n = 0; n < nb / 4; n++) { const float *p = P + id[n] * 3; float w = 1 / (m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]), X = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) * w, Y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) * w, q = r * w; if (X - q < x0) x0 = X - q; if (Y - q < y0) y0 = Y - q; if (X + q > x1) x1 = X + q; if (Y + q > y1) y1 = Y + q; } e[0] = x0; e[1] = y0; e[2] = x1; e[3] = y1; return JS_UNDEFINED; }

// ------------------------------------------------------------------ data model, jendela, dan perangkat
static uint8_t *mesh; static size_t meshN; static char *meshj; static size_t meshjN; static uint8_t *hurufB, *hurufC; static size_t hurufN, hurufM;
FN(n_meshBin) { return JS_NewArrayBuffer(c, mesh, meshN, 0, NULL, NULL, 0); }
static void *lepasIsi(JSRuntime *r, void *o, void *p, size_t n) { if (!n) { free(p); return NULL; } return realloc(p, n); }
// isi berkas kostum, dilepas sendiri sesudah tidak dipakai
FN(n_kos) { const char *t = JS_ToCString(c, v[0]); char b[80]; snprintf(b, sizeof b, "kos-%.40s.bin", t ? t : ""); JS_FreeCString(c, t); size_t z = 0; uint8_t *p = layar_aset(b, &z); if (!p) return JS_ThrowTypeError(c, "berkas %s tidak ada", b); return JS_NewArrayBuffer(c, p, z, 0, lepasIsi, NULL, 0); }
// teks dari sepotong isi berkas
FN(n_teks) { size_t z = 0; uint8_t *p = JS_GetArrayBuffer(c, &z, v[0]); size_t o = (size_t)I(1), n = (size_t)I(2); if (!p || o > z || n > z - o) return JS_ThrowRangeError(c, "di luar berkas"); return JS_NewStringLen(c, (char*)p + o, n); }
// membuang satu bentuk dari kartu grafis: larik simpul beserta kedua penyangganya
FN(n_buang) { GLuint a = (GLuint)I(0), q[2] = {0, 0}; if (!a) return JS_UNDEFINED; GLint x = 0; glBindVertexArray(a); glGetIntegerv(GL_ELEMENT_ARRAY_BUFFER_BINDING, &x); q[0] = (GLuint)x; glGetVertexAttribiv(0, GL_VERTEX_ATTRIB_ARRAY_BUFFER_BINDING, &x); q[1] = (GLuint)x; glBindVertexArray(0); glDeleteVertexArrays(1, &a); glDeleteBuffers(2, q); return JS_UNDEFINED; }
FN(n_meshJson) { return JS_NewStringLen(c, meshj, meshjN); }
FN(n_soft) { const char *r = (const char*)glGetString(GL_RENDERER); return JS_NewBool(c, r && (strstr(r, "llvmpipe") || strstr(r, "SwiftShader") || strstr(r, "softpipe"))); }
FN(n_arg) { return JS_NewFloat64(c, layar_nilai(I(0))); }
FN(n_wall) { return JS_NewFloat64(c, layar_jam()); }
FN(n_buka) { layar_buka(I(0), I(1), I(2), I(3), I(4), I(5)); return JS_UNDEFINED; }
FN(n_tutup) { layar_tutup(I(0)); return JS_UNDEFINED; }
FN(n_siap) { int r[4]; return JS_NewInt32(c, layar_siap(I(0), r)); }
FN(n_letak) { int r[4] = {0}; layar_siap(I(0), r); return JS_NewInt32(c, r[I(1) & 3]); }
FN(n_bunyi) { layar_bunyi(I(0)); return JS_UNDEFINED; }
FN(n_getar) { layar_getar(I(0)); return JS_UNDEFINED; }
FN(n_kabari) { const char *a = JS_ToCString(c, v[0]), *b = JS_ToCString(c, v[1]); layar_kabari(a ? a : "", b ? b : ""); JS_FreeCString(c, a); JS_FreeCString(c, b); return JS_UNDEFINED; }
FN(n_now) { return JS_NewFloat64(c, inti_jam()); }
FN(n_catat) { const char *a = JS_ToCString(c, v[0]); layar_catat(a ? a : "?"); JS_FreeCString(c, a); return JS_UNDEFINED; }
static const struct { const char *n; JSCFunction *f; int a; } NF[] = {
#define E(n, a) { #n, n_##n, a }
  E(target, 4), E(rapikan, 5), E(tempel, 3), E(bening, 1), E(extent, 5), E(soft, 0), E(c2new, 2), E(c2save, 1), E(c2restore, 1), E(c2set, 7), E(c2mul, 7), E(c2begin, 1), E(c2close, 1), E(c2move, 3), E(c2line, 3), E(c2quad, 5), E(c2cubic, 7), E(c2ell, 8), E(c2color, 5), E(c2grad, 5), E(c2fill, 1), E(c2stroke, 4), E(c2clip, 1), E(c2rect, 5), E(c2clear, 1), E(c2measure, 2), E(c2text, 5), E(faceTex, 2), E(lapis, 3), E(lapisTex, 4), E(phys, 4), E(xform, 4), E(rows, 4), E(jauh, 3), E(cepat, 1), E(meshBin, 0), E(meshJson, 0), E(kos, 1), E(teks, 3), E(buang, 1), E(arg, 1), E(signNew, 2), E(signTex, 1), E(bunyi, 1), E(getar, 1), E(wall, 0), E(buka, 6), E(tutup, 1), E(siap, 1), E(letak, 2), E(kabari, 2), E(now, 0), E(catat, 1),
#undef E
};

// ------------------------------------------------------------------ hidup dan matinya
static int onInterrupt(JSContext *r, void *o) { return jsUntil > 0 && inti_jam() > jsUntil; }
static int rusak = 0, gagal = 0, awal = 0; static double kapan[15]; static int kapanN = 0;
static JSValue panggil(const char *fn, int n, JSValue *av) { JSValue g = JS_GetGlobalObject(cx), f = JS_GetPropertyStr(cx, g, fn); if (!strcmp(fn, "mulai") || !strcmp(fn, "regl")) awal = 60; else if (awal > 0 && !strcmp(fn, "frame")) awal--; jsUntil = inti_jam() + (awal == 60 ? 90 : awal > 0 ? 45 : 3); /* menyiapkan kode gambar pertama kali, juga gambar-gambar pertamanya, bisa lama di HP */ JSValue r = JS_Call(cx, f, g, n, av); jsUntil = 0; if (JS_IsException(r)) { report(fn); gagal = 1; r = JS_UNDEFINED; } for (int i = 0; i < n; i++) JS_FreeValue(cx, av[i]); JS_FreeValue(cx, f); JS_FreeValue(cx, g); return r; }
// setelah galat: pulihkan otak Rona. Kalau berulang terus dalam waktu singkat, inti_rusak() memberi tahu pemanggil supaya semuanya dimulai ulang.
static void periksa(void) { if (!gagal) return; gagal = 0; double now = inti_jam(), old = kapan[kapanN % 15]; kapan[kapanN % 15] = now; kapanN++; inti_pulih++; if (kapanN % 4 == 0) JS_RunGC(rt); JS_FreeValue(cx, panggil("pulih", 0, NULL)); if (gagal || (kapanN > 15 && now - old < 10)) { gagal = 0; rusak = 1; } }
int inti_rusak(void) { return rusak; }
double inti_angka(const char *fn, int n, const double *a) { if (!cx || rusak) return 0; JSValue av[16]; for (int i = 0; i < n; i++) av[i] = JS_NewFloat64(cx, a[i]); JSValue r = panggil(fn, n, av); double d = 0; if (!gagal) JS_ToFloat64(cx, &d, r); JS_FreeValue(cx, r); periksa(); return d; }
// memanggil fungsi JS dengan satu teks; hasilnya teks baru (dibebaskan dengan free) atau NULL
char *inti_teks(const char *fn, const char *s) { if (!cx || rusak) return NULL; JSValue a = JS_NewString(cx, s ? s : ""), r = panggil(fn, 1, &a); char *o = NULL; if (!gagal) { const char *t = JS_ToCString(cx, r); if (t) { o = strdup(t); JS_FreeCString(cx, t); } } JS_FreeValue(cx, r); periksa(); return o; }
int inti_mulai(void) {
  size_t n = 0; char *app; rusak = gagal = 0; memset(kapan, 0, sizeof kapan); kapanN = 0; if (!mesh) mesh = layar_aset("mesh.bin", &meshN); if (!meshj) meshj = (char*)layar_aset("mesh.json", &meshjN); if (!hurufB) hurufB = layar_aset("huruf.ttf", &hurufN); if (!mesh || !meshj || !hurufB) { snprintf(inti_galat, sizeof inti_galat, "berkas model tidak terbaca"); return 0; }
  if (!face) { face = plutovg_font_face_load_from_data(hurufB, hurufN, 0, NULL, NULL); daftarHuruf(hurufB, hurufN, punya[0]); hurufC = layar_aset("huruf2.ttf", &hurufM); if (hurufC) { face2 = plutovg_font_face_load_from_data(hurufC, (unsigned)hurufM, 0, NULL, NULL); if (face2) daftarHuruf(hurufC, hurufM, punya[1]); } } lupakan(); GLint ms = 0; glGetIntegerv(GL_MAX_SAMPLES, &ms); samples = ms >= 4 ? 4 : ms;
  app = (char*)layar_aset("rona.js", &n); if (!app) { snprintf(inti_galat, sizeof inti_galat, "rona.js tidak terbaca"); return 0; }
  rt = JS_NewRuntime(); if (!rt) { free(app); return 0; } JS_SetMaxStackSize(rt, 1 << 20); JS_SetMemoryLimit(rt, (size_t)128 << 20); JS_SetInterruptHandler(rt, onInterrupt, NULL); cx = JS_NewContext(rt); JSValue g = JS_GetGlobalObject(cx), N = JS_NewObject(cx), G = JS_NewObject(cx);
  for (size_t i = 0; i < sizeof GLF / sizeof *GLF; i++) JS_SetPropertyStr(cx, G, GLF[i].n, JS_NewCFunction(cx, GLF[i].f, GLF[i].n, GLF[i].a)); for (size_t i = 0; i < sizeof GLC / sizeof *GLC; i++) JS_SetPropertyStr(cx, G, GLC[i].n, JS_NewInt32(cx, GLC[i].x)); for (size_t i = 0; i < sizeof NF / sizeof *NF; i++) JS_SetPropertyStr(cx, N, NF[i].n, JS_NewCFunction(cx, NF[i].f, NF[i].n, NF[i].a)); JS_SetPropertyStr(cx, N, "gl", G); JS_SetPropertyStr(cx, g, "N", N); JS_FreeValue(cx, g);
  JSValue r = JS_Eval(cx, app, n, "rona.js", JS_EVAL_TYPE_GLOBAL); free(app); if (JS_IsException(r)) { report("mulai"); inti_henti(); return 0; } JS_FreeValue(cx, r); return 1; }
void inti_henti(void) { for (int i = 0; i < 6; i++) if (c2s[i].c) { plutovg_canvas_destroy(c2s[i].c); plutovg_surface_destroy(c2s[i].s); memset(&c2s[i], 0, sizeof c2s[i]); } if (cx) JS_FreeContext(cx); cx = NULL; if (rt) JS_FreeRuntime(rt); rt = NULL; lupakan(); }
// konteks gambar hilang: semua nomor tekstur lama tidak berlaku lagi
void inti_gl_baru(void) { lupakan(); inti_angka("regl", 0, NULL); }
int inti_eval(const char *s) { if (!cx) return 0; jsUntil = inti_jam() + 60; JSValue r = JS_Eval(cx, s, strlen(s), "uji", 0); jsUntil = 0; int ok = !JS_IsException(r); if (!ok) report("uji"); JS_FreeValue(cx, r); return ok; }

// ------------------------------------------------------------------ jadwal pengingat, bisa dipakai tanpa Rona: mesin kecil yang hanya memuat ingat.js
char *inti_jadwal(const char *perintah) {
  size_t n = 0; char *app = (char*)layar_aset("jadwal.js", &n), *o = NULL; if (!app) return NULL; JSRuntime *R = JS_NewRuntime(); if (!R) { free(app); return NULL; } JS_SetMaxStackSize(R, 256 << 10); JS_SetMemoryLimit(R, (size_t)32 << 20); JSContext *C = JS_NewContext(R); JSValue r = JS_Eval(C, app, n, "jadwal.js", JS_EVAL_TYPE_GLOBAL); free(app);
  if (!JS_IsException(r)) { JS_FreeValue(C, r); JSValue g = JS_GetGlobalObject(C), f = JS_GetPropertyStr(C, g, "jadwal"), a = JS_NewString(C, perintah); r = JS_Call(C, f, g, 1, &a); JS_FreeValue(C, a); JS_FreeValue(C, f); JS_FreeValue(C, g); }
  if (JS_IsException(r)) { JSValue e = JS_GetException(C); const char *m = JS_ToCString(C, e); layar_catat(m ? m : "galat jadwal"); if (m) JS_FreeCString(C, m); JS_FreeValue(C, e); } else { const char *t = JS_ToCString(C, r); if (t) { o = strdup(t); JS_FreeCString(C, t); } JS_FreeValue(C, r); } JS_FreeContext(C); JS_FreeRuntime(R); return o; }
