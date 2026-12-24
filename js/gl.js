// Mesin gambar WebGL2: kaca bening di belakang, cahaya bergaya anime, bayangan, garis tepi, rambut dan kain.
(function () {
  'use strict';
  const M = R.M;
  const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler2DShadow;\n';

  // ---------- titik (vertex) ----------
  const VS_IO = `
uniform mat4 uVP, uB0, uB1, uLVP; uniform vec4 uOut; uniform vec3 uHC;
out vec3 vN, vP, vR, vT3; out vec4 vC, vE, vK; `;
  const VS_END = `
  vP = p; vN = n;
#ifdef OUTLINE
  p += n * uOut.x * ow;
#endif
#ifdef SHADOW
  gl_Position = uLVP * vec4(p, 1.);
#else
  gl_Position = uVP * vec4(p, 1.);
#endif
}`;
  const VS = {
    rigid: `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aE;` + VS_IO + `
void main(){
  vec3 p = mix((uB0*vec4(aP,1.)).xyz, (uB1*vec4(aP,1.)).xyz, aE.x);
  vec3 n = normalize(mix(mat3(uB0)*aN, mat3(uB1)*aN, aE.x));
  vR = aP; vC = aC; vE = vec4(aE.xyz, aE.w*255.); vK = vec4(aN, 0.); vT3 = vec3(0.,1.,0.); float ow = aE.z;` + VS_END,

    // Tali: posisi titik simpul dibaca dari tekstur, lalu dilengkungkan halus (Catmull-Rom).
    rope: `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aQ; layout(location=2) in vec3 aK;
uniform sampler2D uNodes;` + VS_IO + `
vec4 nd(int i, int r){ return texelFetch(uNodes, ivec2(i, r), 0); }
void main(){
  int r = int(aQ.x + .5); vec4 h = nd(15, r); int N = int(h.x + .5);
  float f = aP.z * float(N - 1); int i = min(int(floor(f)), N - 2); float t = f - float(i);
  vec4 b = nd(i, r), c = nd(i + 1, r);
  vec4 a = i > 0 ? nd(i - 1, r) : 2.*b - c; vec4 d = i < N - 2 ? nd(i + 2, r) : 2.*c - b;
  float t2 = t*t, t3 = t2*t;
  vec4 P = .5*((2.*b) + (c - a)*t + (2.*a - 5.*b + 4.*c - d)*t2 + (3.*b - a - 3.*c + d)*t3);
  vec3 T = normalize(.5*((c - a) + 2.*(2.*a - 5.*b + 4.*c - d)*t + 3.*(3.*b - a - 3.*c + d)*t2).xyz + 1e-6);
  vec3 up = dot(h.yzw, h.yzw) > .01 ? h.yzw : normalize(P.xyz - uHC);
  vec3 nn = up - T*dot(up, T); nn = length(nn) < .05 ? normalize(cross(T, vec3(.3, .1, .95))) : normalize(nn);
  vec3 bb = cross(T, nn);
  float w = aQ.y * P.w, th = aQ.z * P.w, x = aP.x + aK.x, y = aP.y;
  vec3 p = P.xyz + bb*(x*w) + nn*(y*th - aK.y*x*x*w + aK.z);
  vec3 n = normalize(bb*(aP.x*th) + nn*(aP.y*w) + bb*(aK.y*2.*x*max(aP.y, 0.)*w) + 1e-6);
  vR = vec3(aP.x, aP.y, aP.z); vC = vec4(1.); vE = vec4(aQ.w, 1., 1., 0.); vK = vec4(nn, 0.); vT3 = T; float ow = 1. - smoothstep(.93, 1., aP.z)*.7;` + VS_END,

    // Kain: kisi simulasi yang kasar dihaluskan dengan B-spline dua arah.
    cloth: `
layout(location=0) in vec2 aP; uniform sampler2D uNodes; uniform ivec4 uGrid; uniform vec4 uClo; uniform vec3 uCam;` + VS_IO + `
vec3 nc(int i, int j){ return texelFetch(uNodes, ivec2(i, uGrid.z + j), 0).xyz; }
vec3 nd(int i, int j){ int U = uGrid.x, V = uGrid.y;
  if (uGrid.w == 1) { int k = clamp(i, 0, U - 1), l = clamp(j, 0, V - 1); vec3 p = nc(k, l); if (i < 0) p = 2.*p - nc(1, l); else if (i >= U) p = 2.*p - nc(U - 2, l); if (j < 0) p += nc(k, 0) - nc(k, 1); else if (j >= V) p += nc(k, V - 1) - nc(k, V - 2); return p; }
  i = ((i % U) + U) % U;
  if (j < 0) return 2.*texelFetch(uNodes, ivec2(i, uGrid.z), 0).xyz - texelFetch(uNodes, ivec2(i, uGrid.z + 1), 0).xyz;
  if (j >= V) return 2.*texelFetch(uNodes, ivec2(i, uGrid.z + V - 1), 0).xyz - texelFetch(uNodes, ivec2(i, uGrid.z + V - 2), 0).xyz;
  return texelFetch(uNodes, ivec2(i, uGrid.z + j), 0).xyz; }
vec4 bs(float t){ float s = 1. - t; return vec4(s*s*s, 3.*t*t*t - 6.*t*t + 4., 3.*s*s*s - 6.*s*s + 4., t*t*t)/6.; }
vec4 bd(float t){ float s = 1. - t; return vec4(-s*s, 3.*t*t - 4.*t, -3.*s*s + 4.*s, t*t)*.5; }
void main(){
  float fu = aP.x*float(uGrid.w == 1 ? uGrid.x - 1 : uGrid.x), fv = aP.y*float(uGrid.y - 1);
  int iu = uGrid.w == 1 ? min(int(floor(fu)), uGrid.x - 2) : int(floor(fu)), iv = min(int(floor(fv)), uGrid.y - 2);
  vec4 wu = bs(fu - float(iu)), wv = bs(fv - float(iv)), du = bd(fu - float(iu)), dv = bd(fv - float(iv));
  vec3 p = vec3(0.), pu = vec3(0.), pv = vec3(0.);
  for (int j = 0; j < 4; j++) { vec3 a = vec3(0.), b = vec3(0.);
    for (int i = 0; i < 4; i++) { vec3 q = nd(iu - 1 + i, iv - 1 + j); a += q*wu[i]; b += q*du[i]; }
    p += a*wv[j]; pu += b*wv[j]; pv += a*dv[j]; }
  vec3 n = normalize(cross(pv, pu) + 1e-6);
  p += n * uClo.x;
  vR = vec3(aP, 0.); vC = vec4(1.); vE = vec4(0., 1., 1., 0.); vK = vec4(n, 0.); vT3 = normalize(pv + 1e-6); float ow = 1.;` + VS_END.replace('gl_Position = uVP * vec4(p, 1.);', `gl_Position = uVP * vec4(p, 1.);
  if (uClo.w > 0.) { vec4 q = uVP * vec4(p - normalize(uCam - p)*uClo.w*smoothstep(.06, .13, min(aP.x, 1. - aP.x)), 1.); gl_Position.z = q.z/q.w*gl_Position.w; } // rok yang tertutup jas dianggap sedikit lebih jauh, jadi tidak menembus jasnya`),
  };

  // ---------- warna (fragment) ----------
  const FS_IO = `
in vec3 vN, vP, vR, vT3; in vec4 vC, vE, vK; out vec4 o;
uniform vec3 uL, uCam, uHC, uP0, uP1, uP2, uP3, uAcc; uniform vec4 uCol, uCol2, uMisc, uFR; uniform float uA, uTime; uniform mat4 uLVP; uniform mat4 uB0; uniform vec4 uSM;
uniform sampler2D uFace, uSign; uniform sampler2DShadow uSh;
float ss(float a, float b, float x){ float d = b - a, t = clamp((x - a)/(abs(d) < 1e-7 ? 1e-7 : d), 0., 1.); return t*t*(3. - 2.*t); } // smoothstep bawaan tidak dijamin untuk batas terbalik, jadi pakai rumus sendiri
float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(h1(i), h1(i + 1.), f); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
float shade(vec3 p, vec3 n){
  vec4 q = uLVP*vec4(p + n*.035, 1.); vec3 c = q.xyz*.5 + .5; c.z -= uSM.y; if (c.x < .01 || c.y < .01 || c.x > .99 || c.y > .99 || c.z > 1.) return 1.; float s = 0.; float e = uSM.x;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) s += texture(uSh, vec3(c.xy + vec2(float(i), float(j))*e, c.z));
  vec2 q2 = min(c.xy, 1. - c.xy); return mix(1., s/9., ss(.01, .07, min(q2.x, q2.y))); } // memudar di tepi peta bayangan, jadi tidak ada garis potong
// bayangan rambut di wajah: tepinya lebih lembut supaya tidak tampak seperti coretan
float shadeS(vec3 p, vec3 n){
  vec4 q = uLVP*vec4(p + n*.035, 1.); vec3 c = q.xyz*.5 + .5; c.z -= uSM.w; if (c.x < .02 || c.y < .02 || c.x > .98 || c.y > .98 || c.z > 1.) return 1.; float s = 0., w = 0.; float e = uSM.z;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { float k = 1. - .16*float(i*i + j*j)*.5; s += k*texture(uSh, vec3(c.xy + vec2(float(i), float(j))*e, c.z)); w += k; }
  vec2 q2 = min(c.xy, 1. - c.xy); return mix(1., s/w, ss(.02, .08, min(q2.x, q2.y))); }
// Dua nada ala anime dengan peralihan lembut, cahaya tepi, dan pantulan dari bawah.
vec3 toon(vec3 lit, vec3 dark, vec3 n, vec3 v, float sh, float ao, float soft, float rimK){
  float nl = dot(n, uL)*.5 + .5;
  float k = ss(.47 - soft, .47 + soft, nl*mix(.72, 1., ao))*mix(.0, 1., sh);
  vec3 c = mix(dark, lit, k);
  c *= mix(.86, 1., ao);
  c += lit*vec3(.10, .085, .07)*max(-n.y, 0.)*(1. - k)*1.2;                 // pantulan lantai
  c *= .965 + .07*(n.y*.5 + .5);
  float f = 1. - max(dot(n, v), 0.);
  float rim = ss(.62, .86, f)*ss(-.25, .55, dot(n, normalize(vec3(.75, .35, -.35))));
  c += (lit*.35 + .28)*rim*rimK*(.45 + .55*sh);
  return c; }
vec3 pal(float t){ return t < .5 ? mix(uP0, uP1, ss(0., .5, t)) : mix(uP1, uP2, ss(.5, 1., t)); }
#ifdef KOSTUM
// kostum: uK0 = warna kain, nomor motif; uK1 = warna motif, kerapatan motif; uK2 = warna tepi, jenis tepi (0 jahitan, 1 bulu putih, 2 pita emas, 3 renda)
uniform vec4 uK0, uK1, uK2;
float di(float d){ float a = max(fwidth(d), .0015); return smoothstep(a, -a, d); }
float bintangF(vec2 p, float r){ float a = atan(p.x, p.y), n = 6.2831853/5.; a = abs(mod(a + n*.5, n) - n*.5); vec2 q = length(p)*vec2(cos(a), sin(a)); vec2 A = vec2(r, 0.), B = r*.46*vec2(cos(n*.5), sin(n*.5)); vec2 e = B - A, w = q - A; return (e.x*w.y - e.y*w.x)/length(e)*-1.; }
float hatiF(vec2 p, float r){ p /= r; p.y += .32; p.x = abs(p.x); float d; if (p.y + p.x > 1.) d = length(p - vec2(.25, .75)) - .35355; else { vec2 a = p - vec2(0., 1.), b = p - .5*max(p.x + p.y, 0.); d = sqrt(min(dot(a, a), dot(b, b)))*sign(p.x - p.y); } return d*r; }
float warnaH(vec2 i){ return fract(sin(dot(i, vec2(41.3, 289.1)))*43758.5453); }
vec3 pesta(float h){ return h < .2 ? vec3(1., .52, .62) : h < .4 ? vec3(1., .82, .34) : h < .6 ? vec3(.42, .80, 1.) : h < .8 ? vec3(.52, .88, .62) : vec3(.74, .60, 1.); }
vec3 motif(vec2 p){
  float id = floor(uK0.a + .5); vec3 a = uK0.rgb, b = uK1.rgb; if (id < .5) return a; vec2 q = p*uK1.a; float f = 0., aa = fwidth(q.x) + fwidth(q.y);
  if (id == 1.) f = di(abs(fract(q.y) - .5) - .25);                                  // garis mendatar
  else if (id == 2.) f = di(abs(fract(q.x + q.y) - .5) - .25);                        // tongkat permen
  else if (id == 3. || id == 4. || id == 7. || id == 10.) { q.x += .5*mod(floor(q.y), 2.); vec2 c = floor(q), g = fract(q) - .5; float h = warnaH(c), an = (h - .5)*.9; g = mat2(cos(an), -sin(an), sin(an), cos(an))*g;
    if (id == 3.) f = max(di(bintangF(g, .30)), di(length(g - vec2(.40, .36)) - .035)); else if (id == 4.) f = di(hatiF(g, .40));
    else if (id == 7.) { float r = length(g), t = abs(mod(atan(g.y, g.x) + .5236, 1.0471976) - .5236); vec2 k = r*vec2(cos(t), sin(t)); f = max(di(max(abs(k.y) - .020, r - .33)), di(max(abs(abs(k.y) - (k.x - .17)*.8) - .020, max(.17 - k.x, k.x - .27)))); }
    else { vec2 k = vec2(abs(g.x), g.y)*1.15; float w = max(max(length(k - vec2(.0, -.02)) - .10, -1.), -1.); float s = max(length((k - vec2(.17, .05))*vec2(1., 1.25)) - .20, -(length(k - vec2(.13, -.16)) - .125)); s = max(s, -(length(k - vec2(.30, -.13)) - .115)); f = max(di(min(w, s)), di(max(abs(k.x - .055) - .035, abs(k.y - .10) - .055 + k.x*.3))); } }
  else if (id == 5.) { vec2 g = fract(q) - .5, k = abs(g); vec2 r = vec2(k.x + k.y, k.x - k.y)*.7071; float e = length((r - vec2(.345, 0.))*vec2(1., 1.75)) - .255; f = di(e); f *= 1. - di(max(abs(r.y) - .016, abs(r.x - .345) - .13)); f = max(f, di(length(g) - .035)); vec2 z = .5 - k; f = max(f, di(length(z) - .055)); } // kawung
  else if (id == 6.) { vec2 r = vec2(q.x + q.y, q.x - q.y)*.7071; float k = fract(r.y); float l = di(abs(k - .5) - .36); float s = sin(r.x*6.2831853 + sin((k - .5)*5.)*1.7); f = l*di(-(s*.5 + .12)*.16); f = max(f, (1. - l)*di(length(vec2((fract(r.x*2.) - .5)*.5, (k < .5 ? k : k - 1.))) - .075)); f = max(f, di(abs(abs(k - .5) - .385) - .012)); } // parang
  else if (id == 8.) { float r = -1., bs = 9.; for (int j = 1; j >= 0; j--) { vec2 g = vec2(q.x - .5*mod(floor(q.y*2.) - float(j), 2.), q.y*2.); vec2 c = vec2(floor(g.x) + .5, floor(g.y) - float(j)); vec2 k = vec2(g.x - c.x, (g.y - c.y)*.5); float d = length(k); if (d < .5) { r = d; } } f = r < 0. ? 0. : di(abs(fract(r*6. + .25) - .5) - .17); } // ombak dan awan
  else if (id == 9.) { q.x += .37*mod(floor(q.y), 2.); vec2 c = floor(q); vec2 g = fract(q) - .5 - (vec2(warnaH(c + 3.), warnaH(c + 7.)) - .5)*.42; float h = warnaH(c), an = h*6.28; g = mat2(cos(an), -sin(an), sin(an), cos(an))*g; f = h > .5 ? di(max(abs(g.x) - .17, abs(g.y) - .065)) : di(length(g) - .115); b = pesta(warnaH(c + 11.)); } // kertas warna-warni
  else if (id == 11.) { vec2 r = vec2(q.x + q.y, q.x - q.y), c = floor(r), g = fract(r); float o = mod(c.x + c.y, 2.); float t = o > .5 ? g.x : g.y; b = mix(b, a, .5 + .5*warnaH(vec2(o, 3.))); f = .25 + .75*o; f *= .80 + .20*smoothstep(0., .3, t)*smoothstep(1., .7, t); float e = min(min(g.x, 1. - g.x), min(g.y, 1. - g.y)); a = mix(a*.72, a, smoothstep(.0, .08, e)); } // anyaman ketupat
  else if (id == 12.) { q.x += .5*mod(floor(q.y), 2.); vec2 g = fract(q) - .5; float r = length(g), t = atan(g.y, g.x); f = max(di(abs(r - .20 - .055*cos(t*6.)) - .022), di(r - .065)); f = max(f, di(abs(r - .43) - .012)*.55); f = max(f, .35*di(abs(fract(q.x*6. + q.y*6.) - .5) - .07)); } // renda
  else if (id == 13.) { vec2 g = fract(q); float u = step(g.x, .5), v = step(g.y, .5); f = (u + v)*.42; f = max(f, max(di(abs(g.x - .75) - .02), di(abs(g.y - .75) - .02))); } // kotak-kotak
  else if (id == 14.) return mix(b, a, di(-(p.y - uK1.a)));                             // atas dan bawah beda warna
  f = mix(f, .30, smoothstep(.55, 1.6, aa)); return mix(a, b, f); }
// tepi kain: e = jarak dari tepi, satuan sama dengan Rona
vec3 tepi(vec3 b, float e, vec2 p, inout float kilau){ float t = floor(uK2.a + .5);
  if (t < .5) return mix(b, uK2.rgb, smoothstep(.0105, .006, abs(e - .040))*.85);
  if (t < 1.5) { float w = .105 + .016*(n2(p*26.) - .5); float k = di(e - w); return mix(b*mix(.80, 1., smoothstep(0., .05, e - w)), uK2.rgb*(.90 + .14*n2(p*60.)), k); }
  if (t < 2.5) { float k = di(abs(e - .040) - .026); kilau = max(kilau, k*.9); return mix(b, uK2.rgb*(.92 + .16*smoothstep(.3, .7, fract((p.x + p.y)*22.))), k); }
  float s = .075 + .028*abs(sin(p.x*34.)); return mix(b, mix(uK2.rgb, b, .55*di(length(vec2((fract(p.x*10.8) - .5)*.09, e - .045)) - .017)), di(e - s)); }
#endif
`;
  const FS = {
    flat: `void main(){ o = vec4(uCol.rgb*uA, uA); }`,
    outline: `uniform sampler2D uDummy; void main(){
#ifdef HAIR
#ifdef POTONG
  if (dot(vP, uCol2.xyz) > uCol2.w) discard; // rambut di dalam topi
#endif
  float cut = smoothstep(.66, 1., vR.z), s2 = n1((vR.x*9. + vE.x*7.31 + sin(vR.z*4. + vE.x)*.35)*2.7 + 31.);
  if (cut*1.12 - (.38 + .62*s2)*.90 + abs(vR.x)*.12*cut > .02) discard;
  vec3 c = mix(uP0*.50, pal(clamp(.10 + vR.z, 0., 1.))*.58, .6); if (vE.x > 500.) c = mix(uP0, uP3, .45)*.62;
#elif defined(SKIRT)
  if (uMisc.z < .5 && vR.y > .9) discard; vec3 c = uMisc.z > 1.5 ? vec3(.27, .33, .52) : mix(uP0, uP1, .5)*.5;
#else
  vec3 c = uCol.rgb;
#endif
  o = vec4(c*uA, uA); }`,
    shadow: `void main(){ o = vec4(1.); }`,

    // Kulit dan wajah
    face: `void main(){
  vec3 v = normalize(uCam - vP), n = normalize(vN);
  vec3 sph = normalize(mat3(uB0)*(vR - vec3(0., .02, -.25))); vec3 ns = normalize(mix(n, sph, .82));
  float sh = shadeS(vP, n), fr = smoothstep(.05, .35, vK.z);
  vec3 lit = uCol.rgb, dark = uCol2.rgb;
  float nl = dot(ns, uL)*.5 + .5; float k = smoothstep(.40, .50, nl)*mix(.40, 1., sh);
  vec3 c = mix(dark, lit, k); c += vec3(.040, -.004, -.014)*k*(1. - k)*3.2;
  float f = 1. - max(dot(n, v), 0.);
  c += vec3(.20, .13, .09)*smoothstep(.6, .92, f)*smoothstep(-.2, .6, dot(n, normalize(vec3(.75, .35, -.35))));
  c = mix(c, c*vec3(.96, .84, .82), smoothstep(-.55, -.98, vR.y)*.55);       // bawah dagu
  vec2 uv = (vR.xy - uFR.xy)/uFR.zw; vec4 t = texture(uFace, vec2(uv.x, 1. - uv.y), -.7)*fr;
  if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1. || vR.z < 0.) t = vec4(0.);
#ifdef THROUGH
  float w = t.a*uMisc.x; if (w < .01) discard; o = vec4(t.rgb*uMisc.x, w)*uA; return;
#endif
  float es = mix(1., .90, (1. - k)*.7); c = c*(1. - t.a) + t.rgb*es;
  o = vec4(c*uA, uA); }`,
    skin: `void main(){
  vec3 v = normalize(uCam - vP), n = normalize(vN); float sh = shade(vP, n);
  vec3 c = toon(uCol.rgb, uCol2.rgb, n, v, sh, 1., .07, .55);
  o = vec4(c*uA, uA); }`,

    // Rambut: arah helai dipakai untuk kilau memanjang, ditambah serat halus yang terpisah di ujung.
    hair: `void main(){
#ifdef POTONG
  if (dot(vP, uCol2.xyz) > uCol2.w) discard; // rambut di dalam topi
#endif
  vec3 v = normalize(uCam - vP), n0 = normalize(vN), T = normalize(vT3);
  float id = vE.x, inner = step(500., id), x = vR.x, t = vR.z;
  float aa = fwidth(x)*24.; float seedx = x*9. + id*7.31 + sin(t*4. + id)*.35;
  float s1 = n1(seedx), s2 = mix(n1(seedx*2.7 + 31.), .5, smoothstep(.5, 1.6, aa)), s3 = mix(n1(seedx*6.1 + 77.), .5, smoothstep(.2, .7, aa));
  float s = s1*.45 + s2*.33 + s3*.22;
  // ujung terbelah jadi serat
  float cut = smoothstep(.70, 1., t); float al = 1. - smoothstep(.0, .22, cut*1.12 - (.38 + .62*s2)*1.02 + abs(x)*.12*cut);
  if (al < .02) discard;
  vec3 up = normalize(vP - uHC); vec3 n = normalize(mix(n0, up, mix(.50, .93, uMisc.z)) + normalize(cross(T, up) + 1e-5)*(s - .5)*.40);
  float sh = shade(vP, n0);
  float g = clamp(.10 + t*.84 + (s - .5)*.14, 0., 1.);
  vec3 base = mix(pal(g), mix(mix(uP3, uP1, .30), uP3, smoothstep(.10, .75, t)), inner);
  base *= .90 + .20*s; base *= 1. - .30*smoothstep(.55, 1., abs(x))*(1. - uMisc.z);
  vec3 dark = base*mix(vec3(.50, .60, .82), vec3(.62, .70, .90), inner);
  float occ = mix(.62, 1., smoothstep(-.2, .55, dot(n0, up)*.6 + .4))*mix(1., .74, uMisc.x);
  vec3 c = toon(base, dark, n, v, sh, occ, .13, .85);
  // kilau ala Kajiya-Kay, dua lapis
  vec3 H = normalize(normalize(uL + vec3(0., .25, .25)) + v);
  vec3 T1 = normalize(T + up*(-.34 + (s - .5)*.24)), T2 = normalize(T + up*(-.05 + (s2 - .5)*.4));
  float a1 = dot(T1, H), a2 = dot(T2, H); float k1 = pow(sqrt(max(1. - a1*a1, 0.)), 110.), k2 = pow(sqrt(max(1. - a2*a2, 0.)), 26.);
  float front = smoothstep(-.1, .45, dot(up, v))*(.35 + .65*sh)*(1. - .85*smoothstep(.50, .80, t));
  c += mix(uP2, vec3(1.), .45)*smoothstep(.34, .95, k1*(.55 + .65*s))*.36*front*(1. - .45*inner)*(1. - .35*uMisc.z);
  c += base*k2*.20*front;
  o = vec4(c*al*uA, al*uA); }`,

    // Ekor bunglon: sisik kecil, belang, dan punggung bergerigi
    tail: `void main(){
  vec3 v = normalize(uCam - vP), n = normalize(vN); float sh = shade(vP, n), t = vR.z;
  float ang = atan(vR.x, vR.y); vec2 q = vec2(ang*2.2, t*uMisc.x); q.x += .5*mod(floor(q.y), 2.); vec2 f = fract(q) - .5; float sc = smoothstep(.52, .30, length(f*vec2(1., 1.1)));
  float band = smoothstep(.42, .58, sin(t*uMisc.y - .6)*.5 + .5);
  vec3 b = mix(uP1, uP0, .15 + .35*t); b = mix(b, uP2, smoothstep(.72, 1., t)*.85); b = mix(b, mix(uP2, uAcc, .25), band*.62);
  float belly = smoothstep(.25, .8, -vR.y); b = mix(b, mix(uP2, vec3(1.), .35), belly*.7); b *= .93 + .10*sc;
  vec3 c = toon(b, b*vec3(.56, .64, .74), n, v, sh, 1., .10, .9);
  vec3 H = normalize(uL + v); c += vec3(1., 1., .92)*smoothstep(.93, .985, dot(n, H))*.30*(.4 + .6*sc);
  o = vec4(c*uA, uA); }`,

    // Benda berwarna: hoodie, sepatu, topeng, boneka. vE.w memilih bahan.
    solid: `
float spiral(vec2 p, float turns, float w){ float r = length(p), a = atan(p.y, p.x); float d = r*turns - a/6.2831853; d = abs(fract(d) - .5); float aa = fwidth(r)*turns + .02; return smoothstep(w + aa, w - aa, d); }
void main(){
  vec3 v = normalize(uCam - vP), n = normalize(vN); float sh = shade(vP, n), m = floor(vE.w + .5), ao = vE.y;
  vec3 b = mix(uAcc, vC.rgb, vC.a); vec3 dk = vec3(.80, .82, .93); float soft = .08, gloss = 0., rim = .7;
#ifdef KOSTUM
  if (m == 4. || m == 12. || m == 13. || m == 14. || m == 19. || m == 9.) { // baju: vP2 = letak di kain
    vec2 kp = vec2(atan(vR.x, vR.z)*.5, vR.y); if (m == 19. || m == 9.) kp = vec2(atan(vR.x, vR.z)*.16, vR.y); vec3 kain = motif(kp), dalam = uCol2.rgb; float fz = step(0., vR.z), ax = abs(vR.x); dk = vec3(.70, .68, .80);
    if (m == 4.) { float w = .172*smoothstep(1.19, 1.80, vR.y); b = kain; float in1 = smoothstep(.004, -.002, ax - w)*fz; float vn = smoothstep(.004, -.002, ax - max(vR.y - 1.60, 0.)*.75); vec3 s2 = mix(dalam, vec3(1., .86, .77), vn); s2 = mix(s2, dalam*.72, smoothstep(.012, .006, abs(ax - max(vR.y - 1.60, 0.)*.75))*step(1.60, vR.y)); b = mix(b, s2, in1); b *= 1. - .16*smoothstep(.05, .0, abs(ax - w))*in1; b = mix(b, b*vec3(.62, .60, .70), smoothstep(.0055, .0025, abs(vR.x - .030))*step(vR.y, 1.19)*fz);
      float sb = uMisc.y; if (sb > .5) { float k = di(abs(vR.y - 1.085) - .046); b = mix(b, uCol.rgb, k); gloss = k*.45; if (sb > 1.5) { vec2 q = abs(vec2(vR.x, vR.y - 1.085)) - vec2(.082, .062); float d = max(q.x, q.y); float r = di(d)*fz; b = mix(b, vec3(1., .80, .30), r*(1. - di(d + .026))); gloss = max(gloss, r*.8); } } }
    else if (m == 12.) { b = floor(uK2.a + .5) == 1. ? uK2.rgb*(.90 + .14*n2(vR.xy*60.)) : floor(uK2.a + .5) == 2. ? mix(kain, uK2.rgb, .92) : uK2.rgb; if (floor(uK2.a + .5) == 2.) gloss = .55; dk = vec3(.78, .78, .90); }
    else if (m == 13.) b = dalam*.94;
    else if (m == 14.) { b = kain; float t = smoothstep(.005, .002, abs(vR.y - 1.388))*step(.45, fract(vR.x*42.)); b = mix(b, uK2.rgb, t*.8); }
    else if (m == 19.) { float w = .052*smoothstep(-.06, .12, vR.y); b = kain; b = mix(b, uK2.rgb, smoothstep(.004, .0, ax - w - .022)*fz); b = mix(b, dalam, smoothstep(.004, .0, ax - w)*fz); for (int i = 0; i < 2; i++) b = mix(b, uK2.rgb, smoothstep(.0145, .011, length(vR.xy - vec2(.0, -.055 + float(i)*-.050)))*fz); b *= .97 + .05*n2(vR.xy*70.); }
    else if (uCol.a < .5) { b = motif(vec2(kp.x*1.35, vR.y)); float lk = di(vR.y + .186); b = mix(b, uK2.rgb, lk); } // rok boneka
    else { float a = atan(vR.x, vR.z); b = mix(uP1, uP0, .22 + .30*smoothstep(.1, -.3, vR.y)); b *= .93 + .12*n1(a*26.); dk = vec3(.60, .66, .76); } }
  else if (m == 5.) { b = uK0.rgb*(.95 + .08*n2(vR.xy*42.)); dk = vec3(.68, .68, .80); }
  else if (m == 11.) { vec3 q = vR; float sole = smoothstep(-.050, -.056, q.y); b = mix(uK0.rgb, uK1.rgb, smoothstep(.060, .068, q.y)); b = mix(b, uK0.rgb*.55, sole); dk = vec3(.66, .66, .78); gloss = mix(.55, .2, sole); }
  else if (m >= 30.) { // hiasan kepala, leher, dan punggung
    if (m == 31.) { b *= .90 + .16*n2(vR.xy*24. + vR.z*17.); dk = vec3(.78, .82, .94); soft = .14; }                                      // bulu
    else if (m == 32.) { gloss = .95; dk = vec3(.70, .56, .52); b *= .92 + .16*smoothstep(-.6, .8, n.y); }                                // emas
    else if (m == 33.) { vec2 c = floor(vec2(atan(vR.x, vR.z)*9., vR.y*30.)); float h = warnaH(c); b = mix(b, vec3(1.), step(.86, h)*(.35 + .65*step(.5, fract(uTime*.8 + h*7.)))); gloss = .8; } // gemerlap
    else if (m == 34.) { float t = vC.a; b = vC.rgb*(1. + .10*sin(uTime*11. + vR.x*40.)); o = vec4(mix(b, vec3(1.), .15)*uA, uA); return; }  // nyala api: tidak kena bayangan
    else if (m == 35.) { b = motif(vec2(atan(vR.x, vR.z)*uMisc.x, vR.y)); dk = vec3(.70, .68, .80); }                                   // kain bermotif, melingkar
    else if (m == 36.) { b = motif(vR.xy); dk = vec3(.70, .68, .80); }                                                                    // kain bermotif, rata
    else if (m == 37.) { b *= .86 + .16*abs(sin(atan(vR.x, vR.z)*uMisc.y)); dk = vec3(.66, .62, .74); soft = .12; }                       // berusuk, misalnya labu
    else if (m == 39.) { // labu: berusuk, wajahnya menyala. Letaknya dalam satuan kepala husky
      float a = atan(vR.x, vR.z); b *= .84 + .18*abs(cos(a*4.)); dk = vec3(.74, .56, .52); vec2 q = vec2(abs(vR.x), vR.y - .555); float f = step(.05, vR.z);
      float mt = max(q.y - .118 + 1.55*abs(q.x - .108), -(q.y - .022)), hd = max(q.y + .008 + 1.6*q.x - .026, -(q.y + .030)); float my = q.y + .088 - 1.55*q.x*q.x, mu = max(abs(my) - .034, q.x - .175); mu = max(mu, -max(abs(q.x - .060) - .021, -(my - .004))); mu = max(mu, -max(abs(q.x - .118) - .018, my + .004));
      float d = min(min(mt, hd), mu), w = di(d)*f, r = di(d - .013)*f; b = mix(b, vec3(.42, .16, .05), r*(1. - w)); if (w > .5) { vec3 g = mix(vec3(1., .72, .18), vec3(1., .95, .55), smoothstep(.02, -.03, d) + .12*sin(uTime*7.)); o = vec4(g*uA, uA); return; } }
    else if (m == 38.) { gloss = .30; dk = vec3(.72, .72, .84); }                                                                          // licin
    else { dk = vec3(.74, .72, .84); } }
  else
#endif
  if (m == 1.) { float a = atan(vR.x, vR.z)*uMisc.x; float r = abs(sin(a)); n = normalize(n + normalize(cross(n, vec3(0., 1., 0.)) + 1e-5)*cos(a)*sign(sin(a))*.35); b *= .90 + .10*r; }
  else if (m == 2.) { gloss = .45; dk = vec3(.79, .82, .93); }
  else if (m == 3.) { b = mix(uP1, uP0, .25); dk = vec3(.55, .64, .74); gloss = .15; }
  else if (m == 4.) { float fz = step(0., vR.z), ax = abs(vR.x), w = .172*smoothstep(1.19, 1.80, vR.y); vec3 scrub = mix(uP1, uP0, .28); // bukaan jas memperlihatkan kemeja biru
    float in1 = smoothstep(.004, -.002, ax - w)*fz; vec3 sh2 = scrub; float vn = smoothstep(.004, -.002, ax - max(vR.y - 1.60, 0.)*.75); sh2 = mix(sh2, vec3(1., .86, .77), vn); sh2 = mix(sh2, scrub*.72, smoothstep(.012, .006, abs(ax - max(vR.y - 1.60, 0.)*.75))*step(1.60, vR.y));
    b = mix(b, sh2, in1); b *= 1. - .16*smoothstep(.05, .0, abs(ax - w))*in1; float sm = smoothstep(.0055, .0025, abs(vR.x - .030))*step(vR.y, 1.19)*fz; b = mix(b, b*vec3(.62, .68, .84), sm);
    float bk = 1. - fz, bl = max(smoothstep(.006, .003, abs(abs(vR.y - 1.12) - .032))*step(ax, .27), smoothstep(.006, .003, abs(ax - .27))*step(abs(vR.y - 1.12), .032)); b = mix(b, b*vec3(.62, .68, .84), bl*bk); b = mix(b, b*vec3(.70, .76, .90), smoothstep(.005, .002, ax)*bk*step(vR.y, 1.70)*step(vR.y, 1.088));
    dk = vec3(.80, .83, .94); }
  else if (m == 12.) { dk = vec3(.80, .83, .94); }
  else if (m == 13.) { b = mix(uP1, uP0, .28); dk = vec3(.60, .66, .82); }
  else if (m == 14.) { float t = smoothstep(.005, .002, abs(vR.y - 1.388))*step(.45, fract(vR.x*42.)); b = mix(b, uAcc, t*.8); dk = vec3(.80, .83, .94); }
  else if (m == 15.) { vec2 q = vR.xy - vec2(-.295, 1.328); vec3 blu = mix(uP1, uP0, .4); b = mix(b, blu, smoothstep(.058, .060, q.y)); b = mix(b, vec3(1.), smoothstep(.010, .007, abs(q.y - .077))*step(abs(q.x), .018)); float k = spiral((q - vec2(-.030, .018)), 26., .22)*step(length(q - vec2(-.030, .018)), .034); b = mix(b, blu, k);
    float ln = 0.; for (int i = 0; i < 4; i++) { float y = .038 - float(i)*.026; float x0 = i < 2 ? .012 : -.056, x1 = i == 3 ? .020 : .056; ln = max(ln, smoothstep(.0055, .0035, abs(q.y - y))*step(x0, q.x)*step(q.x, x1)); } b = mix(b, vec3(.52, .62, .80), ln); dk = vec3(.82, .85, .94); gloss = .35; }
  else if (m == 16.) { b = mix(uP1, uP0, .30); dk = vec3(.62, .68, .84); gloss = .55; }
  else if (m == 17.) { float w = sin(atan(vR.x, vR.z)*110.); b = mix(uP0, uP1, .10)*(.94 + .06*w); b = mix(b, vec3(1.), smoothstep(.014, .009, abs(vR.y + .145 + .02*vR.z/1.15))*.85); dk = vec3(.60, .66, .82); }
  else if (m == 18.) { vec2 q = vR.xy; float ln = 0.; for (int i = 0; i < 7; i++) { float y = .150 - float(i)*.044; float x1 = i == 0 ? -.02 : (i == 3 || i == 6) ? .05 : .125; ln = max(ln, smoothstep(.0065, .004, abs(q.y - y))*step(-.128, q.x)*step(q.x, x1)); } b = mix(b, vec3(.50, .60, .80), ln); float bar = 0.; for (int i = 0; i < 4; i++) { float x = -.10 + float(i)*.036, h = .025 + .018*float((i*2) % 5); bar = max(bar, step(abs(q.x - x), .012)*step(-.205, q.y)*step(q.y, -.205 + h)); } b = mix(b, mix(uP1, uP0, .3), bar); dk = vec3(.84, .87, .95); }
  else if (m == 19.) { float fz = step(0., vR.z), ax = abs(vR.x), w = .052*smoothstep(-.06, .12, vR.y); b = mix(b, mix(uP1, uP0, .28), smoothstep(.004, .0, ax - w)*fz); b = mix(b, vec3(.50, .58, .80), smoothstep(.0075, .004, abs(ax - w))*fz*step(-.13, vR.y)); for (int i = 0; i < 2; i++) b = mix(b, mix(uP0, uP1, .2), smoothstep(.0125, .009, length(vR.xy - vec2(.026, -.075 + float(i)*-.045)))*fz); b = mix(b, vec3(.50, .58, .80), smoothstep(.006, .003, abs(vR.y + .035))*step(.055, ax)*step(ax, .105)*fz); dk = vec3(.80, .83, .94); b *= .97 + .05*n2(vR.xy*70.); }
  else if (m == 5.) { dk = vec3(.62, .60, .72); b *= .94 + .12*n2(vR.xy*42.); }
  else if (m == 6.) { b = mix(b, uP2, .0); dk = vec3(.74, .66, .70); }
  else if (m == 11.) { vec3 q = vR; float sole = smoothstep(-.050, -.056, q.y); vec3 blue = mix(uP1, uP0, .35);
    vec3 up = vC.rgb; up = mix(up, blue, smoothstep(-.058, -.066, q.z)*smoothstep(.088, .080, q.y)); // tumit
    float toe = length(vec2(q.x*1.05, (q.z - .245)*1.0)); up = mix(up, vec3(1.), smoothstep(.118, .112, toe)); up = mix(up, blue*.9, smoothstep(.007, .003, abs(toe - .118))*step(.12, q.z)); // ujung karet
    float sd = abs((q.z - .045)*.80 + (q.y + .010)*.62); up = mix(up, blue, smoothstep(.021, .016, sd)*smoothstep(.060, .075, abs(q.x))*step(-.05, q.y)*step(q.y, .06)); // garis samping
    float tg = smoothstep(.050, .044, abs(q.x))*step(.015, q.z)*step(.0, q.y); float lc = smoothstep(.10, .35, sin(q.z*112.)); up = mix(up, mix(vec3(.80, .87, .97), blue, lc*.85), tg*step(q.z, .165)); // tali
    up = mix(up, blue*.85, smoothstep(.086, .092, q.y)*smoothstep(.104, .098, q.y)); up = mix(up, vec3(.72, .80, .94), smoothstep(.104, .110, q.y));
    vec3 so = mix(vec3(1.), blue, smoothstep(.0135, .0095, abs(q.y + .100))); so = mix(so, vec3(.74, .82, .95), smoothstep(-.120, -.128, q.y)); b = mix(up, so, sole); dk = vec3(.79, .82, .93); gloss = mix(.18, .45, sole); }
  else if (m == 9.) { float a = atan(vR.x, vR.z); b = mix(uP1, uP0, .22 + .30*smoothstep(.1, -.3, vR.y)); b *= .93 + .12*n1(a*26.); dk = vec3(.60, .66, .76); }
  else if (m == 10.) { // wajah boneka: uMisc = lirik x, lirik y, kelopak, mulut terbuka; uCol = mata senyum, mata silang, rona, lengkung mulut; uCol2 = alis, air mata
    vec2 q = vec2(abs(vR.x), vR.y); float f = step(0., vR.z), sx = vR.x < 0. ? -1. : 1.; vec3 ink = vec3(.16, .09, .08);
    vec2 p = vec2(vR.x - sx*.115, vR.y + .045), g = p - uMisc.xy*vec2(.020, .016); float op = clamp(uMisc.z, 0., 1.3), hp = step(.5, uCol.x), dz = step(.5, uCol.y), sl = step(op, .22), nm = (1. - hp)*(1. - dz)*(1. - sl);
    b = mix(b, vec3(1., .56, .48), smoothstep(.054, .020, length((q - vec2(.185, -.118))*vec2(1., 1.4)))*min(.62 + .5*uCol.z, 1.)*f);
    b = mix(b, ink, smoothstep(.051, .046, length(g/vec2(1., max(op, .2))))*f*nm); b = mix(b, vec3(1.), smoothstep(.0175, .0135, length(g - vec2(-.015, .018*op)))*f*nm*step(.55, op)); b = mix(b, vec3(1.), smoothstep(.0085, .006, length(g - vec2(.017, -.021*op)))*f*nm*step(.55, op));
    float ar = abs(p.y - .018 + 14.*p.x*p.x)/sqrt(1. + 784.*p.x*p.x), cl = abs(p.y + .010 - 8.*p.x*p.x)/sqrt(1. + 256.*p.x*p.x), xx = min(abs(p.x - p.y), abs(p.x + p.y))*.7071;
    b = mix(b, ink, smoothstep(.0105, .0065, ar)*step(abs(p.x), .046)*hp*(1. - dz)*f); b = mix(b, ink, smoothstep(.0095, .0055, cl)*step(abs(p.x), .044)*sl*(1. - hp)*(1. - dz)*f); b = mix(b, ink, smoothstep(.0105, .0065, xx)*step(max(abs(p.x), abs(p.y)), .034)*dz*f);
    float bw = abs(q.y - .040 - uCol2.x*(q.x - .115)*.55); b = mix(b, mix(uP1, uP0, .45), smoothstep(.0095, .0055, bw)*step(abs(q.x - .115), .040)*step(.08, abs(uCol2.x))*f);
    float mo = clamp(uMisc.w, 0., 1.), cv = uCol.w, my = -.146 + 9.5*vR.x*vR.x*cv + (cv < 0. ? .016 : 0.); vec3 lip = mix(ink, vec3(.72, .30, .28), .35);
    b = mix(b, lip, smoothstep(.0085, .005, abs(vR.y - my)/sqrt(1. + 361.*cv*cv*vR.x*vR.x))*step(abs(vR.x), .054)*step(mo, .12)*f);
    vec2 mq = vec2(vR.x, vR.y + .150)/vec2(.026 + .016*mo, .010 + .034*mo); float me = length(mq); b = mix(b, vec3(.50, .12, .14), smoothstep(1.06, .94, me)*step(.12, mo)*f); b = mix(b, vec3(1., .52, .50), smoothstep(1.06, .94, me)*smoothstep(-.05, -.35, mq.y)*step(.12, mo)*f);
    b = mix(b, vec3(.62, .84, 1.), smoothstep(.020, .015, length((vec2(q.x - .128, vR.y + .108 + .030*fract(uTime*.9)))*vec2(1.25, .85)))*step(.3, uCol2.y)*f);
    dk = vec3(.88, .72, .66); b *= .97 + .05*n2(vR.xy*60.); }
  else if (m == 7.) { b = mix(uP2, uP1, .35); dk = vec3(.60, .68, .74); gloss = .3; }
  vec3 c = toon(b, b*dk, n, v, sh, ao, soft, rim);
  vec3 H = normalize(uL + v); float hh = max(dot(n, H), 0.); c += vec3(1.)*(smoothstep(.955, .985, hh)*.75 + pow(hh, 28.)*.18)*gloss*(.35 + .65*sh);
  o = vec4(c*uA, uA); }`,

    // Papan kayu: serat, mata kayu, paku, dan tulisan. uMisc = (nomor bilah atau 9 untuk tiang, geser y, geser x, menyala), uCol.xy = setengah ukuran papan
    papan: `
void main(){
  vec3 v = normalize(uCam - vP), n = normalize(vN); float sh = shade(vP, n), id = uMisc.x, pole = step(8.5, id); vec3 p = vR; vec2 q = pole > .5 ? p.yx : p.xy;
  float wob = n2(vec2(q.x*1.1 + id*7.3, q.y*2.4 + id*3.7)); vec2 kc = id < .5 ? vec2(-1.22, .36) : vec2(1.17, -.06); float kd = length((q - kc)*vec2(.62, 1.5)), kn = (1. - pole)*smoothstep(.42, .0, kd);
  float u = q.y*15. + wob*3.4 + sin(q.x*1.25 + id*2.1)*.75 + kn*3.2, g = fract(u), ln = smoothstep(.0, .16, g)*smoothstep(1., .62, g);
  vec3 lt = vec3(.965, .775, .530), md = vec3(.870, .635, .395), dp = vec3(.640, .415, .235); vec3 b = mix(md, lt, .30 + .70*ln); b *= .955 + .07*n2(vec2(q.x*26., q.y*95.)); b *= id < .5 ? 1. : id < 8.5 ? .965 : .90;
  float ring = abs(fract(kd*9.) - .5)*2.; b = mix(b, mix(dp, md, ring*.6), (1. - pole)*smoothstep(.17, .13, kd)*.75);
  if (pole < .5) { float e = min(uCol2.x - abs(p.x), uCol2.y - abs(p.y)); b = mix(b, dp, smoothstep(.060, .012, e)*.55);
    { vec2 c = vec2(abs(p.x) - uCol2.x + .13, uCol2.y > .5 ? abs(p.y) - uCol2.y + .13 : p.y); float d = length(c); b = mix(b, dp*.72, smoothstep(.054, .038, d)*.5); b = mix(b, vec3(.50, .58, .74), smoothstep(.034, .028, d)); b = mix(b, vec3(.86, .92, 1.), smoothstep(.014, .008, length(c - vec2(-.009, .010)))); }
    vec2 t = (p.xy + vec2(uMisc.z, uMisc.y))/(uCol.xy*2.) + .5; vec4 tx = texture(uSign, vec2(t.x, 1. - t.y), -.6)*step(.5, n.z*0. + step(.03, p.z)); float worn = .93 + .07*ln; b = b*(1. - tx.a*worn) + tx.rgb*worn; }
  b += vec3(.10, .09, .05)*uMisc.w;
  vec3 c = toon(b, b*vec3(.70, .66, .78), n, v, sh, vE.y, .09, .55); vec3 H = normalize(uL + v); c += smoothstep(.965, .99, max(dot(n, H), 0.))*.10*sh; o = vec4(c*uA, uA); }`,

    // Bulu husky: dua warna dengan batas berjumbai, wajah, telapak, bandana. uMisc.x: 1 = kaki, 2 = ekor; selain itu bahan dari vE.w.
    // Kepala: uMisc = (0, lirik x, lirik y, kelopak), uCol = (mata senyum, rona, alis, lengkung mulut), uCol2 = (rahang, hidung)
    fur: `
float zg(float x){ float i = floor(x), f = x - i; return abs(f - .5)*2.*(.50 + 1.0*h1(i*1.37 + 4.2)); }
void main(){
  vec3 v = normalize(uCam - vP), n = normalize(vN), p = vR; if (!gl_FrontFacing) n = -n; float sh = shade(vP, n), ao = vE.y, k0 = uMisc.x, m = k0 > .5 ? 20. + k0 : floor(vE.w + .5);
  vec3 wh = vec3(.985, .990, 1.), hi = vec3(.700, .735, .810), co = vec3(.440, .480, .580), dp = vec3(.275, .305, .400), ink = vec3(.085, .095, .165);
  vec3 b = wh; float coat = 0., gloss = 0., soft = .10; vec3 dkW = vec3(.765, .820, .935), dkC = vec3(.62, .66, .83);
  if (m == 1.) { // kepala: topeng putih, batas abu-abu turun di tengah dahi
    float ax = abs(p.x), sx = p.x < 0. ? -1. : 1., fz = smoothstep(-.20, .04, p.z);
    float bd = mix(-.20, .058 + .128*smoothstep(.012, .118, ax) - .270*smoothstep(.275, .440, ax), fz) + (zg(ax*21. + p.z*9.) - .5)*.038;
    coat = smoothstep(-.006, .006, p.y - bd); float e0 = p.y - bd; vec3 c0 = mix(co, dp, smoothstep(.05, .30, p.y + .10*n1(ax*30.))); c0 = mix(hi, c0, smoothstep(.0, .055, e0 + .02*zg(ax*31. + 5.))); float an = atan(p.x, p.z + .02); c0 *= .94 + .11*n1(an*13. + p.y*6. + 40.);
    b = mix(wh, c0, coat); float ff = smoothstep(.06, .16, p.z);
    // rona pipi dengan tiga garis kecil
    { vec2 q = vec2(ax, p.y) - vec2(.306, -.092); b = mix(b, vec3(1., .60, .62), smoothstep(1., .15, length(q/vec2(.088, .052)))*.62*uCol.y*ff); float l = 0.; for (int i = -1; i <= 1; i++) { float t = q.x - float(i)*.026 - q.y*.45; l = max(l, smoothstep(.0050, .0022, abs(t))*step(abs(q.y), .020)); } b = mix(b, vec3(.93, .42, .46), l*.60*min(uCol.y*1.4, 1.)*ff); }
    // alis: bulatan abu-abu di atas mata
    { vec2 q = vec2(ax - .152, p.y - .126 - .014*uCol.z); float a = uCol.z*.55 + .12; q = vec2(q.x*cos(a) + q.y*sin(a), -q.x*sin(a) + q.y*cos(a)); b = mix(b, co, smoothstep(1.12, .90, length(q/vec2(.040, .0205)))*ff*.92); }
    // mata bulat: biru es, garis tebal gelap seperti celak
    vec2 e = vec2((p.x - sx*.198)*sx, p.y - .002), g = vec2(uMisc.y*sx, uMisc.z)*vec2(.018, .016); float op = clamp(uMisc.w, 0., 1.25), hp = step(.5, uCol.x), sl = (1. - hp)*step(op, .16), nm = (1. - hp)*(1. - sl);
    float lim = mix(-.066, .110, min(op, 1.)) - e.x*.16*(1. - min(op, 1.)), d0 = length(e/vec2(.074, .080)); float inE = smoothstep(1.02, .97, d0), rim0 = smoothstep(1.24, 1.17, length((e - vec2(.004, .007))/vec2(.076, .081)));
    vec3 ir = mix(vec3(.66, .94, 1.), vec3(.13, .42, .86), smoothstep(-.070, .066, e.y)); ir = mix(ir, vec3(.07, .18, .46), smoothstep(.78, .98, d0)); float pu = smoothstep(1.06, .94, length((e - g)/vec2(.038, .043))); ir = mix(ir, vec3(.035, .065, .19), pu);
    ir = mix(ir, vec3(.88, .99, 1.), smoothstep(1.1, .6, length((e - vec2(0., -.049))/vec2(.042, .019)))*.75); ir = mix(ir, vec3(1.), smoothstep(1.08, .92, length((e - vec2(-.022*sx, .033) - g*.35)/vec2(.0225, .0235)))); ir = mix(ir, vec3(1.), smoothstep(1.1, .9, length((e - vec2(.027*sx, -.027) - g*.35)/vec2(.0110, .0115))));
    float vis = smoothstep(.004, -.004, e.y - lim); b = mix(b, ink, rim0*nm*vis*ff); b = mix(b, ir, inE*nm*vis*ff); float lw = .0135 + .006*smoothstep(-.03, .07, e.x); b = mix(b, ink, smoothstep(lw, lw - .006, abs(e.y - min(lim, .089 - 9.*e.x*e.x)))*step(abs(e.x - .006), .080)*nm*step(op, .97)*ff);
    b = mix(b, ink, smoothstep(.0125, .0085, abs(e.y - .014 + 11.*e.x*e.x)/sqrt(1. + 290.*e.x*e.x))*step(abs(e.x), .074)*hp*ff); b = mix(b, ink, smoothstep(.0115, .0080, abs(e.y + .020 - 6.*e.x*e.x)/sqrt(1. + 115.*e.x*e.x))*step(abs(e.x), .072)*sl*ff);
    // garis hidung, mulut, lidah, taring, bintik kumis
    float mz = smoothstep(.20, .27, p.z), mo = clamp(uCol2.x, 0., 1.), cv = uCol.w, w = mix(.082, .132, mo), u = min(ax/w, 1.), yu = -.128 - .024*sin(u*3.14159)*max(cv, .3) + mix(.010, .034, mo)*u*u*cv, dep = mo*.158, yl = yu - dep*sqrt(max(1. - u*u, 0.));
    b = mix(b, ink, smoothstep(.0085, .0050, ax)*step(p.y, -.088)*step(-.130, p.y)*mz);
    if (mo > .03) { float in1 = smoothstep(.003, -.003, p.y - yu)*smoothstep(-.003, .003, p.y - yl)*step(ax, w)*mz; vec3 c1 = mix(vec3(.30, .07, .12), vec3(.47, .13, .19), smoothstep(yu - .02, yu - dep, p.y)); vec2 q = vec2(p.x, p.y - (-.128 - dep + .046 + .004*sin(uTime*9.)))/vec2(.074, .072); float tn = smoothstep(1.04, .97, length(q))*smoothstep(.02, .12, dep); vec3 c2 = mix(vec3(1., .56, .60), vec3(.90, .38, .45), smoothstep(-.2, .9, q.y)); c2 = mix(c2, vec3(.86, .34, .42), smoothstep(.0055, .0025, ax)*step(-.55, q.y)*.8); c2 = mix(c2, vec3(1., .80, .82), smoothstep(.34, .10, length(q - vec2(-.38, -.10)))*.7); c1 = mix(c1, c2, tn); c1 = mix(c1, vec3(1.), smoothstep(.0, .004, p.y - (yu - .027*(1. - abs(ax - .078)/.0165)))*step(abs(ax - .078), .0165)*smoothstep(.15, .4, mo)); b = mix(b, c1, in1); b = mix(b, ink, smoothstep(.0085, .0050, abs(p.y - yl)/sqrt(1. + 6.*mo*u*u))*step(ax, w)*mz); coat *= 1. - in1; }
    b = mix(b, ink, smoothstep(.0085, .0050, abs(p.y - yu))*step(ax, w)*mz);
    for (int i = 0; i < 3; i++) { vec2 q = i == 0 ? vec2(.074, -.088) : i == 1 ? vec2(.104, -.074) : vec2(.102, -.104); b = mix(b, mix(co, hi, .4), smoothstep(.0080, .0045, length(vec2(ax, p.y) - q))*mz*.75); }
    soft = .12; }
  else if (m == 2.) { // badan: punggung abu-abu, rumbai dada dan perut putih
    float s = p.y - (.400 + .150*smoothstep(.0, .26, p.z) - .060*smoothstep(-.10, -.36, p.z)) + (zg(p.z*17. + 2.) - .5)*.075; float fr = p.z - (.150 + .10*zg(p.y*15.) - .20*smoothstep(.62, .82, p.y)); coat = smoothstep(-.007, .007, s)*smoothstep(.007, -.007, fr);
    vec3 c0 = mix(co, dp, smoothstep(.48, .66, p.y + .06*n1(p.z*20.))); c0 = mix(hi, c0, smoothstep(.0, .075, s + .03*zg(p.z*25. + 9.))); c0 *= .94 + .11*n1(p.z*40. + p.x*30. + floor(p.y*14.)*3.1); b = mix(wh, c0, coat); b = mix(b, hi*1.12, smoothstep(.17, .26, abs(p.x) + .05*zg(p.y*17.))*smoothstep(.08, .16, p.z)*.75*(1. - coat)); b = mix(b, wh*vec3(.90, .93, 1.), smoothstep(.28, .14, p.y)*.5); soft = .12; }
  else if (m == 3.) { float el = length(vec2(p.x/.112, (p.y - .070)/.150)) + .10*(zg(atan(p.x, p.y - .06)*5. + 3.) - .5), fr = step(.05, vK.z); float inn = smoothstep(1.03, .97, el)*fr; b = mix(co, dp, .30 + .5*smoothstep(.06, .20, p.y)); b *= .94 + .11*n1(p.x*60. + p.y*12.); coat = 1. - inn; vec3 c1 = mix(wh, vec3(.98, .74, .76), smoothstep(1., .55, length(vec2(p.x/.066, (p.y - .050)/.105)) + .12*(zg(p.x*46.) - .5))); b = mix(b, c1, inn); dkW = vec3(.80, .72, .80); }
  else if (m == 4.) { b = wh; soft = .12; }
  else if (m == 5.) { float t = max(smoothstep(.0060, .0030, abs(abs(p.x) - .021 - max(.10 - p.z, 0.)*.06)), 0.)*smoothstep(.060, .078, p.z)*step(p.y, .012); b = mix(b, vec3(.50, .60, .80), t*.85); float pad = smoothstep(-.80, -.93, vK.y); b = mix(b, vec3(1., .66, .70), pad); }
  else if (m == 6.) { b = vec3(.095, .125, .235); gloss = 1.; dkC = vec3(.6); coat = 1.; }
  else if (m == 7.) { b = vec3(.52, .13, .19); dkW = vec3(.60, .55, .62); ao = .75; }
  else if (m == 8.) { b = mix(vec3(1., .53, .58), vec3(.86, .34, .42), smoothstep(.010, .003, abs(p.x))*smoothstep(.02, .06, p.z)*step(0., p.y)); dkW = vec3(.82, .66, .74); gloss = .35; }
  else if (m == 10.) { b = mix(uP1, uP0, .45); coat = 1.; }
#ifdef KOSTUM
  else if (m == 10.) { b = uK2.rgb; coat = 1.; dkC = vec3(.70, .68, .80); }
  else if (m == 11.) { float w = vC.g; b = motif(p.xy); b = mix(b, uK2.rgb, smoothstep(.84, .87, w)); if (!gl_FrontFacing) b = uK0.rgb*.7; coat = 1.; dkC = vec3(.70, .68, .80); }
#endif
  else if (m == 11.) { float k = vC.r, w = vC.g; vec3 bl = mix(uP1, uP0, .40); vec2 q = vec2(p.x*15., p.y*15.); q.x += .5*mod(floor(q.y), 2.); b = mix(bl, vec3(1.), smoothstep(.20, .15, length(fract(q) - .5))*.92); b = mix(b, vec3(1.), smoothstep(.86, .89, w)*smoothstep(.98, .95, w)); if (!gl_FrontFacing) b = bl*.8; coat = 1.; }
  else if (m == 12.) { float s = abs(p.y + .35*p.x*p.z*20.*.3) ; b = mix(uP1, uP0, .3); b = mix(b, vec3(1.), smoothstep(.016, .010, abs(abs(p.x) - .055 - .9*p.y*p.y))); gloss = .35; coat = 1.; }
  else if (m == 13.) { b = vec3(1., .985, .95); dkW = vec3(.84, .82, .90); }
  else if (m == 21.) { float t = p.z, id = floor(vE.x + .5), rear = step(1.5, id); float z0 = zg(atan(p.x, p.y)*3.5 + id*3.) ; coat = smoothstep(.02, -.02, t - .60 - .12*z0); b = mix(wh, mix(co, hi, .30 + .3*t), coat); soft = .12; }
  else { float t = p.z, dor = p.x, z0 = zg(t*19. + p.y*2.5); coat = smoothstep(-.10, .10, dor + .12 + .45*(z0 - .5))*smoothstep(.02, -.02, t - .80 - .07*zg(p.y*4. + p.x*3.)); vec3 c0 = mix(co, dp, smoothstep(.25, .9, dor)); c0 = mix(hi, c0, smoothstep(-.05, .45, dor + .3*z0)); c0 *= .92 + .14*n1(p.y*9. + t*46.); b = mix(wh, c0, coat); soft = .13; }
  vec3 c = toon(b, b*mix(dkW, dkC, coat), n, v, sh, ao, soft, .75);
  vec3 H = normalize(uL + v); float hh = max(dot(n, H), 0.); c += (smoothstep(.90, .96, hh)*.80 + pow(hh, 20.)*.25)*gloss*(.4 + .6*sh);
  o = vec4(c*uA, uA); }`,

    // Kucing putih: bercak abu-abu di satu sisi, mata besar kebiruan, pipi merona dengan kumis. Nilai-nilainya sama dengan husky, ditambah telinga: uCol.x = 1 kalau abu-abu
    kucing: `
float zg(float x){ float i = floor(x), f = x - i; return abs(f - .5)*2.*(.50 + 1.0*h1(i*1.37 + 4.2)); }
float ruas(vec2 p, vec2 a, vec2 b, float r0, float r1){ vec2 d = b - a; float t = clamp(dot(p - a, d)/dot(d, d), 0., 1.); return length(p - a - d*t) - mix(r0, r1, t); }
void main(){
  vec3 v = normalize(uCam - vP), n = normalize(vN), p = vR; if (!gl_FrontFacing) n = -n; float sh = shade(vP, n), ao = vE.y, k0 = uMisc.x, m = k0 > .5 ? 20. + k0 : floor(vE.w + .5);
  vec3 wh = vec3(1., .995, .990), hi = vec3(.800, .850, .885), co = vec3(.660, .728, .780), dp = vec3(.520, .595, .665), ink = vec3(.120, .125, .225), pk = vec3(1., .640, .655);
  vec3 b = wh; float coat = 0., gloss = 0., soft = .11; vec3 dkW = vec3(.790, .800, .920), dkC = vec3(.72, .74, .88);
  if (m == 1.) {
    float ax = abs(p.x), sx = p.x < 0. ? -1. : 1., ff = smoothstep(.06, .16, p.z);
    { vec2 c = p.xy - vec2(.345, .285); float a = atan(c.y, c.x), ed = length(c*vec2(1., .98)) - .350 + .022*sin(a*3. + 1.2) + (zg(a*6.5 + p.z*5.) - .5)*.040; coat = smoothstep(.006, -.006, ed); vec3 c0 = mix(hi, co, smoothstep(.0, -.055, ed + .02*zg(a*11.))); c0 = mix(c0, dp, smoothstep(.22, .46, p.y + .05*n1(ax*26.))*.55); b = mix(wh, c0, coat); }
    // pipi merona, dengan kumis putih yang melintasinya
    { vec2 q = vec2(ax, p.y) - vec2(.322, -.112); float r = smoothstep(1.06, .80, length(q/vec2(.092, .066)))*.80*min(uCol.y*1.5, 1.)*ff; b = mix(b, pk, r); float l = 0.; for (int i = -1; i <= 1; i++) { float k = float(i), t = q.y - k*.032 + q.x*k*.32 - .004; l = max(l, smoothstep(.0052, .0026, abs(t))*smoothstep(.075, .060, abs(q.x))); } b = mix(b, vec3(1.), l*r*1.1); }
    // alis kecil
    { vec2 q = vec2(ax - .150, p.y - .158 - .016*uCol.z); float a = .10 - uCol.z*.60; q = vec2(q.x*cos(a) + q.y*sin(a), -q.x*sin(a) + q.y*cos(a)); b = mix(b, ink, smoothstep(.0100, .0062, abs(q.y + 6.*q.x*q.x)/sqrt(1. + 140.*q.x*q.x) + max(abs(q.x) - .030, 0.)*.30)*step(abs(q.x), .046)*ff*.90); }
    // mata: pupil besar, biru terang di bawah, garis atas tebal dengan bulu mata di ujung luarnya
    vec2 e = vec2((p.x - sx*.190)*sx, p.y + .010), g = vec2(uMisc.y*sx, uMisc.z)*vec2(.017, .015); float op = clamp(uMisc.w, 0., 1.25), hp = step(.5, uCol.x), sl = (1. - hp)*step(op, .16), nm = (1. - hp)*(1. - sl);
    float lim = mix(-.080, .134, min(op, 1.)) - e.x*.13*(1. - min(op, 1.)), d0 = length(e/vec2(.092, .100)), inE = smoothstep(1.02, .975, d0), rim0 = smoothstep(1.03, .985, length((e - vec2(.003, .010))/vec2(.1055, .1100))), vis = smoothstep(.004, -.004, e.y - lim);
    vec3 ir = mix(vec3(.52, .93, 1.), vec3(.16, .50, .90), smoothstep(-.092, -.030, e.y)); ir = mix(ir, vec3(.075, .150, .390), smoothstep(-.040, .055, e.y)); ir = mix(ir, vec3(.070, .130, .340), smoothstep(.86, 1.0, d0)*.8); ir = mix(ir, vec3(.045, .055, .160), smoothstep(1.05, .95, length((e - g - vec2(0., .010))/vec2(.0610, .0690))));
    ir = mix(ir, vec3(.74, .98, 1.), smoothstep(1.1, .55, length((e - vec2(0., -.070) - g*.2)/vec2(.050, .017)))*.85); ir = mix(ir, vec3(1.), smoothstep(1.06, .93, length((e - vec2(-.020*sx, .042) - g*.35)/vec2(.0290, .0300)))); ir = mix(ir, vec3(1.), smoothstep(1.1, .9, length((e - vec2(.034*sx, -.022) - g*.35)/vec2(.0120, .0125)))); ir = mix(ir, vec3(.86, .93, 1.), smoothstep(1.1, .9, length((e - vec2(-.040*sx, -.004) - g*.35)/vec2(.0065, .0070)))*.8);
    b = mix(b, ink, rim0*nm*vis*ff); b = mix(b, ir, inE*nm*vis*ff);
    { float lw = .0155 + .008*smoothstep(-.04, .08, e.x), at = min(lim, .1085 - 6.4*e.x*e.x); b = mix(b, ink, smoothstep(lw, lw - .006, abs(e.y - at))*step(abs(e.x - .004), .096)*nm*step(op, .97)*ff); float y0 = min(lim, .052); float lash = min(ruas(e, vec2(.084, y0), vec2(.136, y0 + .030), .0100, .0012), ruas(e, vec2(.092, y0 - .026), vec2(.137, y0 - .008), .0080, .0010)); b = mix(b, ink, smoothstep(.003, -.002, lash)*nm*ff); }
    b = mix(b, ink, smoothstep(.0135, .0095, abs(e.y - .016 + 8.6*e.x*e.x)/sqrt(1. + 230.*e.x*e.x))*step(abs(e.x), .088)*hp*ff); b = mix(b, ink, smoothstep(.0125, .0088, abs(e.y + .024 - 5.*e.x*e.x)/sqrt(1. + 95.*e.x*e.x))*step(abs(e.x), .086)*sl*ff); b = mix(b, ink, smoothstep(.003, -.002, ruas(e, vec2(.078, .006), vec2(.112, .000), .0075, .0010))*sl*ff);
    // mulut kucing
    float mz = smoothstep(.20, .27, p.z), mo = clamp(uCol2.x, 0., 1.), cv = uCol.w, w = mix(.062, .074, mo), u = min(ax/w, 1.), yu = -.1560 - .0245*sin(u*2.55)*max(cv, .35) + .0110*u*u*u*max(cv, 0.) - .020*u*u*max(-cv, 0.), dep = mo*.110, wl = w*.80, ul = min(ax/wl, 1.), yl = -.1560 - .020*max(cv, .35)*sin(min(ax/w, 1.)*2.55) - dep*sqrt(max(1. - ul*ul, 0.));
    b = mix(b, ink, smoothstep(.0072, .0042, ax)*step(p.y, -.126)*step(-.158, p.y)*mz);
    if (mo > .04) { float in1 = smoothstep(.003, -.003, p.y - yu)*smoothstep(-.003, .003, p.y - yl)*step(ax, wl)*mz; vec3 c1 = mix(vec3(.36, .09, .16), vec3(.55, .16, .24), smoothstep(-.16, -.16 - dep, p.y)); vec2 q = vec2(p.x, p.y - (-.166 - dep + .026))/vec2(.044, .046); c1 = mix(c1, mix(vec3(1., .60, .64), vec3(.93, .43, .50), smoothstep(-.2, .9, q.y)), smoothstep(1.04, .97, length(q))*smoothstep(.02, .08, dep)); c1 = mix(c1, vec3(1.), smoothstep(.0, .004, p.y - (yu - .020*(1. - abs(ax - .036)/.0105)))*step(abs(ax - .036), .0105)*smoothstep(.2, .5, mo)); b = mix(b, c1, in1); b = mix(b, ink, smoothstep(.0080, .0048, abs(p.y - yl)/sqrt(1. + 6.*mo*ul*ul))*step(ax, wl)*mz); }
    b = mix(b, ink, smoothstep(.0080, .0048, abs(p.y - yu)/sqrt(1. + .9*u))*step(ax, w)*mz); soft = .12; }
  else if (m == 2.) { // badan putih, bercak abu-abu di pinggul kanan
    vec2 q = vec2(p.y - .455, p.z + .185); float a = atan(q.x, q.y), ed = length(q/vec2(1., 1.10)) - .172 + (zg(a*5. + 2.) - .5)*.044; coat = smoothstep(.007, -.007, ed)*smoothstep(.015, .035, p.x); vec3 c0 = mix(hi, co, smoothstep(.0, -.05, ed)); c0 *= .95 + .09*n1(p.z*38. + p.y*24.); b = mix(wh, c0, coat); b = mix(b, wh*vec3(.92, .935, 1.), smoothstep(.27, .14, p.y)*.6); }
  else if (m == 3.) { float el = length(vec2((p.x - .004)/.098, (p.y - .060)/.175)) + .30*smoothstep(.10, .22, p.y)*abs(p.x)/.06 + .06*(zg(atan(p.x, p.y - .06)*5. + 3.) - .5), inn = smoothstep(1.03, .97, el)*step(.05, vK.z); vec3 c0 = mix(hi, co, smoothstep(-.02, .12, p.y)); b = mix(wh, c0, uCol.x); coat = uCol.x*(1. - inn); vec3 c1 = mix(vec3(1., .70, .715), vec3(.93, .47, .53), smoothstep(.85, .25, length(vec2(p.x/.070, (p.y - .050)/.130)))); float bu = p.y + .010 - .085*zg(p.x*30. + 1.7) + .45*abs(p.x); c1 = mix(c1, wh, smoothstep(.006, -.006, bu)); b = mix(b, c1, inn); dkW = mix(dkW, vec3(.86, .74, .82), inn); }
  else if (m == 5.) { float t = max(smoothstep(.0058, .0030, abs(abs(p.x) - .018 - max(.084 - p.z, 0.)*.06)), 0.)*smoothstep(.050, .066, p.z)*step(p.y, .010); b = mix(b, vec3(.55, .60, .80), t*.85); b = mix(b, vec3(1., .66, .70), smoothstep(-.80, -.93, vK.y)); }
  else if (m == 6.) { b = vec3(1., .52, .57); gloss = .7; dkW = vec3(.84, .66, .76); }
  else if (m == 7.) { b = vec3(.52, .13, .19); dkW = vec3(.60, .55, .62); ao = .75; }
  else if (m == 8.) { b = mix(vec3(1., .58, .63), vec3(.90, .40, .48), smoothstep(.010, .003, abs(p.x))*smoothstep(.02, .06, p.z)*step(0., p.y)); dkW = vec3(.82, .66, .74); gloss = .35; }
#ifdef KOSTUM
  else if (m == 10.) { b = uK2.rgb; coat = 1.; dkC = vec3(.70, .68, .80); }
  else if (m == 11.) { b = motif(p.xy); b = mix(b, uK2.rgb, smoothstep(.84, .87, vC.g)); if (!gl_FrontFacing) b = uK0.rgb*.7; coat = 1.; dkC = vec3(.70, .68, .80); }
#endif
  else if (m == 10.) { b = mix(uP1, uP0, .55); b = mix(b, vec3(1.), smoothstep(.0065, .0035, abs(p.y - .590 + .040*cos(atan(p.x, p.z - .140))))*.9); coat = 1.; }
  else if (m == 14.) { b = mix(vec3(1., .80, .24), vec3(1., .92, .56), smoothstep(.50, .56, p.y)); b = mix(b, vec3(.42, .24, .08), smoothstep(.0065, .0030, abs(p.y - .503))*step(.0, vK.z)*step(abs(p.x), .040)); gloss = 1.1; dkW = vec3(.80, .58, .42); }
  else if (m == 15.) { b = vec3(.80, .85, .94); dkW = vec3(.86, .88, .96); }
  else if (m == 12. || m == 16.) { // bola benang
    vec3 q = normalize(p + 1e-5), a = abs(q); vec2 w = a.x > a.y && a.x > a.z ? vec2(q.y + q.z*.6, 1.) : a.y > a.z ? vec2(q.x*.8 + q.z, 2.) : vec2(q.x - q.y*.7, 3.); float f = abs(fract(w.x*6.5 + w.y*.37) - .5)*2.; b = mix(mix(uP1, uP0, .30), mix(uP2, uP1, .45), m == 16. ? .5 : smoothstep(.10, .75, f)); if (m == 12.) b *= .80 + .20*smoothstep(.0, .45, f); coat = 1.; dkC = vec3(.68, .72, .88); }
  else if (m == 17.) { b = mix(vec3(.835, .655, .440), vec3(.885, .715, .500), n1(p.y*42. + p.x*3.)); b = mix(b, vec3(.93, .80, .60), smoothstep(.004, -.004, abs(p.x) - .045)*step(.02, abs(vK.z))*.55*step(p.y, .30)); if (abs(vK.y) > .8 && p.y > .28) b *= .97; coat = 1.; dkC = vec3(.74, .66, .70); }
  else if (m == 18.) { vec2 e = p.xy - vec2(.082, .014); b = mix(vec3(.42, .68, .95), vec3(.88, .95, 1.), smoothstep(.022, -.030, p.y)); float sk = abs(fract(p.x*24. + .5*mod(floor(p.y*34.), 2.)) - .5); b = mix(b, b*.86, smoothstep(.12, .05, sk)*smoothstep(.055, .030, p.x)*smoothstep(-.105, -.085, p.x)); b = mix(b, vec3(1.), smoothstep(.0165, .0140, length(e))); b = mix(b, ink, smoothstep(.0105, .0085, length(e))); b = mix(b, vec3(.24, .46, .76), smoothstep(.006, .003, abs(p.x - .052 + 6.*p.y*p.y))*step(abs(p.y), .042)); gloss = .5; coat = 1.; }
  else if (m == 19.) { b = mix(vec3(.72, .48, .30), vec3(.80, .57, .37), n1(p.y*30.)); b = mix(b, uP0, step(p.y, -.02)); coat = 1.; }
  else if (m == 20.) { b = mix(mix(uP1, uP0, .35), vec3(1.), smoothstep(-.06, -.17, p.y)); b = mix(b, vec3(1., .80, .30), smoothstep(-.012, .004, p.y)); coat = 1.; }
  else if (m == 23.) { b = vec3(.93, .95, 1.); dkW = vec3(.80, .84, .95); }
  else if (m == 21.) { float t = p.z, id = floor(vE.x + .5); coat = step(2.5, id)*smoothstep(.02, -.02, t - .44 - .12*zg(atan(p.x, p.y)*3.5 + 2.)); b = mix(wh, mix(hi, co, .75 - .5*t), coat); }
  else { float t = p.z, z0 = zg(atan(p.x, p.y)*3.2 + 1.3); coat = smoothstep(.02, -.02, t - .70 - .14*z0); vec3 c0 = mix(dp, co, smoothstep(.0, .45, t + .10*z0)); c0 = mix(c0, hi, smoothstep(.45, .72, t + .10*z0)*.7); b = mix(wh, c0, coat); soft = .13; }
  vec3 c = toon(b, b*mix(dkW, dkC, coat), n, v, sh, ao, soft, .75);
  vec3 H = normalize(uL + v); float hh = max(dot(n, H), 0.); c += (smoothstep(.90, .96, hh)*.80 + pow(hh, 20.)*.25)*gloss*(.4 + .6*sh);
  o = vec4(c*uA, uA); }`,

    // Kain di sepanjang tali: lengan baju, manset rajut, kaus kaki, pita
    solidrope: `void main(){
  vec3 v = normalize(uCam - vP), n = normalize(vN); float sh = shade(vP, n), id = vE.x, t = vR.z, kind = uMisc.x; vec3 b = uCol.rgb; float ang = atan(vR.x, vR.y);
#ifdef KOSTUM
  float kil = 0.; if (kind == 3.) { b = motif(vec2(ang*.17, 1.5 - t*.66)); b = tepi(b, (.90 - t)*.66, vec2(ang*.17, t*.6), kil); n = normalize(n + vT3*.10*cos(t*26. + ang)); }
  else if (kind == 5.) b = motif(vec2(ang*.06, t*.25)); else
#endif
  if (kind == 1.) { float s = smoothstep(.022, .014, abs(t - .70)) + smoothstep(.022, .014, abs(t - .78)); b = mix(b, uAcc, clamp(s, 0., 1.)); n = normalize(n + vT3*.10*cos(t*30. + ang)); }
  else if (kind == 2.) { float a = ang*11.; n = normalize(n + normalize(cross(vT3, n) + 1e-5)*cos(a)*sign(sin(a))*.40); b *= .90 + .10*abs(sin(a)); }
  else if (kind == 3.) { float e = smoothstep(.985, .992, t) + smoothstep(.0055, .003, abs(t - .945))*step(.42, fract(ang*7.)); b = mix(b, b*vec3(.62, .70, .88), clamp(e, 0., 1.)); n = normalize(n + vT3*.10*cos(t*26. + ang)); }
  else if (kind == 4.) { b *= .95 + .05*cos(t*40.); n = normalize(n + vT3*.12*cos(t*34.)); }
  else if (id == 1. && uCol.g < .97 + .1) { float s = smoothstep(.05, .035, abs(t - .13)); b = mix(b, uAcc, s); n = normalize(n + vT3*.22*cos(t*30.)); }
  vec3 c = toon(b, b*(kind == 4. ? vec3(.58, .64, .82) : vec3(.80, .83, .94)), n, v, sh, 1., .09, .7); if (kind == 4.) c += smoothstep(.95, .985, max(dot(n, normalize(uL + v)), 0.))*.35; o = vec4(c*uA, uA); }`,

    // Topeng bunglon: ramah, senyum lebar, mata bulat berbinar, pipi merona. uMisc.x = kedip
    mask: `
float seg(float d, float w){ float a = fwidth(d) + .002; return smoothstep(w + a, w - a, d); }
void main(){
  vec3 v = normalize(uCam - vP), n = normalize(vN); float sh = shade(vP, n); vec3 q = vR; float inside = step(vK.z, -.15);
  vec3 sky = mix(uP1, uP2, .18), navy = vec3(.10, .17, .40); vec3 b = mix(sky, vec3(1.), smoothstep(.02, -.13, q.y + .10*cos(q.x*5.2) - .06)); // moncong putih
  b = mix(b, mix(uP0, uP1, .45), .85*seg(abs(fract((q.y - .30)*7.5) - .5)*.13, .024)*smoothstep(.30, .34, q.y)*step(abs(q.x), .20)*step(q.y, .70)); // belang lembut di jambul
  vec2 e = vec2(abs(q.x) - .245, q.y - .135); float r = length(e), sx = sign(q.x);
  b = mix(b, mix(uP0, uP1, .35), seg(r, .172)); b = mix(b, vec3(1.), seg(r, .150));
  vec2 g = e - vec2(-.016, -.002); float rg = length(g); vec3 iris = mix(mix(uP0, navy, .35), mix(uP1, uP2, .55), smoothstep(.07, -.10, g.y)); float ey = 1. - uMisc.x;
  vec3 eyeC = mix(vec3(1.), iris, seg(rg, .118)); eyeC = mix(eyeC, navy*.72, seg(rg, .080)); eyeC = mix(eyeC, vec3(1.), seg(length((g - vec2(-.036*sx, .042))*vec2(1., .86)), .032)); eyeC = mix(eyeC, vec3(1.), seg(length(g - vec2(.036*sx, -.040)), .015));
  float lid = smoothstep(.0, .012, e.y - (.104 - .55*e.x*e.x*3.2)); eyeC = mix(eyeC, sky, lid); float low = smoothstep(.0, .012, -e.y - (.112 - e.x*e.x*3.0)); eyeC = mix(eyeC, sky, low);
  float ha = seg(abs(e.y + .030 - .085*(1. - e.x*e.x*82.)*step(abs(e.x), .112)), .016)*step(abs(e.x), .104); vec3 shut = mix(vec3(1.), navy, ha);
  b = mix(b, mix(shut, eyeC, step(.5, ey)), seg(r, .150)); b = mix(b, navy, seg(abs(e.y - (.104 - 1.76*e.x*e.x)), .010)*step(abs(e.x), .108)*step(.5, ey)*seg(r, .150));
  b = mix(b, vec3(1., .62, .62), .80*smoothstep(.090, .030, length((vec2(abs(q.x), q.y) - vec2(.335, -.085))*vec2(.82, 1.25)))); // pipi
  float ax = abs(q.x), my = -.255 + 1.55*q.x*q.x; float mo = seg(abs(q.y - my)/sqrt(1. + 9.6*q.x*q.x), .0125)*step(ax, .272)*step(0., q.z); b = mix(b, navy, mo); // senyum
  vec2 dp = vec2(ax, q.y) - vec2(.272, -.140); b = mix(b, navy, seg(length(dp*vec2(1., 1.)), .0165)*step(0., q.z)); b = mix(b, navy, seg(abs(length(dp - vec2(-.012, .0)) - .042), .008)*step(.012, dp.x));
  b = mix(b, mix(uP0, navy, .4), seg(length(vec2(ax - .050, q.y + .128)*vec2(1., 1.5)), .0135)); b = mix(b, vec3(.86, .92, .99), inside);
  vec3 c = toon(b, b*vec3(.76, .80, .92), n, v, sh, vE.y, .09, .8); vec3 H = normalize(uL + v); float hh = max(dot(n, H), 0.); c += vec3(1.)*(smoothstep(.965, .985, hh)*.42 + pow(hh, 24.)*.10)*(.35 + .65*sh)*(1. - inside); o = vec4(c*uA, uA); }`,

    // Rok: sisik bertumpuk sebagai motif, tepi bawah bergelombang mengikuti sisiknya
    skirt: `void main(){
  vec3 v = normalize(uCam - vP), n = normalize(vN); float back = gl_FrontFacing ? 0. : 1.; if (back > .5) n = -n;
  float sh = shade(vP, n); vec2 uv = vR.xy; float C = uMisc.x, Rw = uMisc.y;
  float al = 1.; vec3 b;
  float kil = 0.;
#ifdef KOSTUM
  if (uMisc.z > 1.5) { vec2 kp = vec2((uv.x - .5)*3.3, .985 - uv.y*.665); b = motif(kp); float e = min(min(uv.x, 1. - uv.x)*4.2, 1. - uv.y)*.72; vec2 q = vec2(min(uv.x, 1. - uv.x) - .175, uv.y - .27); vec2 k = abs(q) - vec2(.062, .165); float d = max(k.x*3.4, k.y); b = mix(b, b*vec3(.66, .64, .74), smoothstep(.012, .006, abs(d))*(1. - back)); b = tepi(b, e, vec2(min(uv.x, 1. - uv.x) < (1. - uv.y)*.24 ? uv.y*.9 : uv.x*3.3, uv.y*.4), kil); if (back > .5) b *= vec3(.80, .80, .88); }
  else
#endif
  if (uMisc.z > 1.5) { b = uCol.rgb; float e = min(min(uv.x, 1. - uv.x)*4.2, 1. - uv.y); float st = smoothstep(.0085, .005, abs(e - .055))*step(.42, fract((uv.x*3.1 + uv.y*1.3)*34.)); b = mix(b, uAcc, st*.70*(1. - back));
    vec2 q = vec2(min(uv.x, 1. - uv.x) - .175, uv.y - .27); vec2 k = abs(q) - vec2(.062, .165); float d = max(k.x*3.4, k.y); b = mix(b, b*vec3(.60, .67, .84), smoothstep(.012, .006, abs(d))*(1. - back)); b = mix(b, b*vec3(.80, .84, .93), smoothstep(.014, .008, abs(q.y + .125))*step(d, 0.)*(1. - back)); if (back > .5) b *= vec3(.90, .94, 1.); }
  else if (uMisc.z < .5) {
    float best = -1., edge = 0., rowc = 0., inn = 0.;
    for (int k = 2; k >= 0; k--) { float r = floor(uv.y*Rw) - float(k) + 0.; if (r < -1. || r > Rw - 1.5) continue;
      float cx = (floor(uv.x*C - .5*mod(r, 2.)) + .5 + .5*mod(r, 2.))/C; vec2 d = vec2((uv.x - cx)*C, (uv.y - (r + .35)/Rw)*Rw/1.25);
      float q = length(vec2(d.x*1.9, max(d.y, 0.)*1.02)); if (d.y > -.6 && q < 1.) { best = 1.; edge = smoothstep(.80, .93, q); rowc = (r + 1.)/Rw; inn = d.y; } }
    float aa = fwidth(uv.y)*Rw; if (best < 0.) discard;
    b = mix(mix(uP0, uP1, .55), uP2, smoothstep(.15, 1., rowc + inn*.18)); b = mix(b, mix(uP2, vec3(1.), .6), edge*.75); b *= .93 + .07*smoothstep(-.3, .6, inn);
#ifdef KOSTUM
    b = motif(vec2(uv.x*3.6, -uv.y*.40)); b = mix(b, uK2.rgb, max(smoothstep(.80, .93, uv.y + .035*cos(uv.x*C*6.2831853)), edge*step(.82, rowc))*.95); b *= .94 + .06*smoothstep(-.3, .6, inn);
#endif
  } else {
    float w = .955 + .035*sin(uv.x*C*6.2831853); al = 1. - smoothstep(w - fwidth(uv.y), w, uv.y); if (al < .02) discard;
    b = uCol.rgb; float st = smoothstep(.012, .004, abs(uv.y - .86)); b = mix(b, uAcc, st*.85); }
  float fold = .5 + .5*dot(n, uL); vec3 dk = uMisc.z < .5 ? vec3(.56, .62, .74) : vec3(.80, .74, .82);
  vec3 c = toon(b, b*dk, n, v, sh, uMisc.z > 1.5 ? 1. : mix(.55, 1., smoothstep(.0, .28, uv.y)), uMisc.z > 1.5 ? .10 : .13, .6); c = mix(c, c*(uMisc.z > 1.5 ? vec3(.84, .89, .97) : vec3(.62)), back); c *= .93 + .1*fold;
  float sheen = pow(max(1. - abs(dot(n, v)), 0.), 3.); c += (uMisc.z < .5 ? uP2 : vec3(1.))*sheen*.16*(1. - back);
  o = vec4(c*al*uA, al*uA); }`,

    // Permen karet: selaput bening mengilap
    gum: `void main(){
  vec3 v = normalize(uCam - vP), n = normalize(vN); float f = pow(max(1. - max(dot(n, v), 0.), 0.), 2.2);
  vec3 H = normalize(uL + v), H2 = normalize(normalize(vec3(.6, -.3, .6)) + v); float s = smoothstep(.972, .99, dot(n, H)) + .35*smoothstep(.965, .985, dot(n, H2));
  vec3 c = mix(uAcc, vec3(1.), .25 + .25*f); c = mix(c, vec3(1.), clamp(s, 0., 1.)); float a = clamp(uMisc.x + .55*f + s*.8, 0., 1.);
  o = vec4(c*a*uA, a*uA); }`,

    // Lensa bening kacamata lab dan kaca pembesar, dengan pantulan miring
    lens: `void main(){ vec3 v = normalize(uCam - vP), n = normalize(vN); if (!gl_FrontFacing) n = -n; float f = pow(max(1. - max(dot(n, v), 0.), 0.), 2.5); float d = vR.x*.80 + vR.y*1.25 - uMisc.y; float g = smoothstep(.030, .0, abs(d) - .052*uMisc.z) + .7*smoothstep(.020, .0, abs(d + .150*uMisc.z) - .016*uMisc.z);
  float a = clamp(uMisc.x + .40*f + g*.42, 0., .9); vec3 c = mix(mix(uP1, vec3(1.), .55), vec3(1.), clamp(g + f*.6, 0., 1.)); o = vec4(c*a*uA, a*uA); }`,
    glass: `void main(){ vec3 v = normalize(uCam - vP), n = normalize(vN); if (!gl_FrontFacing) n = -n; float nv = max(dot(n, v), 0.), f = pow(max(1. - nv, 0.), 2.0); vec3 H = normalize(uL + v); float s = smoothstep(.955, .985, max(dot(n, H), 0.)); float rim = smoothstep(.55, .80, f); float mk = uMisc.x*smoothstep(.0045, .002, abs(fract(vR.y*22.) - .5)/22.)*step(abs(atan(vR.x, vR.z)), .34)*step(.04, vR.y)*step(vR.y, .20);
  float a = clamp(.10 + .55*f + s*.85 + rim*.25 + mk*.7, 0., 1.); vec3 c = mix(vec3(.80, .92, 1.), vec3(1.), clamp(s + f, 0., 1.)); c = mix(c, vec3(.30, .48, .80), rim*.55); c = mix(c, vec3(1.), mk); o = vec4(c*a*uA, a*uA); }`,
    // Cairan: dipotong bidang datar yang miring mengikuti goyangan; sisi dalam jadi permukaan air
    liquid: `void main(){ float d = dot(vP, uMisc.xyz) - uMisc.w; if (d > 0.) discard; vec3 v = normalize(uCam - vP), n = normalize(vN); vec3 b = uCol.rgb; float top = smoothstep(-.030, .0, d);
  vec3 c; if (gl_FrontFacing) { float f = 1. - max(dot(n, v), 0.); c = b*(.80 + .25*(n.y*.5 + .5)) + b*.35*f; c = mix(c, uCol2.rgb, top*.45); vec2 q = vR.xy*vec2(26., 22.) - vec2(0., uTime*1.6); vec2 i = floor(q); float r = h2(i); vec2 g = fract(q) - .5 - (vec2(h2(i + 3.), h2(i + 7.)) - .5)*.5; c = mix(c, mix(uCol2.rgb, vec3(1.), .5), smoothstep(.17, .10, length(g))*step(.72, r)*.75); vec3 H = normalize(uL + v); c += smoothstep(.95, .985, max(dot(n, H), 0.))*.5; }
  else c = mix(uCol2.rgb, vec3(1.), .18);
  o = vec4(c*uA, uA); }`,

    // Benang dan bulu mata: warna rata dengan sedikit gradasi
    line: `void main(){ vec3 c = mix(uCol.rgb, uCol2.rgb, clamp(vR.z, 0., 1.)); float a = uA*mix(1., uCol2.a, vR.z)*uCol.a; o = vec4(c*a, a); }`,
  };

  class Engine {
    constructor(gl, w, h) {
      this.gl = gl; this.prog = {}; this.w = w; this.h = h; this.NW = 64; this.NH = 256;
      this.nodes = new Float32Array(this.NW * this.NH * 4);
      this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, this.NW, this.NH, 0, gl.RGBA, gl.FLOAT, null);
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
      this.face = gl.createTexture(); this.faceReady = false;
      const S = this.SS = 1024; this.sm = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.sm);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, S, S, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      this.sfb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sfb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.sm, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.target = null; // bingkai akhir; aplikasi Windows menggantinya dengan bingkai sendiri
    }
    program(kind, frag, defs) {
      const key = kind + '/' + frag + '/' + defs; if (this.prog[key]) return this.prog[key];
      const gl = this.gl, D = (defs ? defs.split(' ').map((d) => '#define ' + d + '\n').join('') : '');
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, HEAD + D + src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(key + ': ' + gl.getShaderInfoLog(s)); return s; };
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS[kind])); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS_IO + FS[frag].replace(/\bsmoothstep\(/g, 'ss('))); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(key + ': ' + gl.getProgramInfoLog(p));
      const u = {}; for (const n of ['uVP', 'uB0', 'uB1', 'uLVP', 'uOut', 'uHC', 'uNodes', 'uGrid', 'uClo', 'uL', 'uCam', 'uP0', 'uP1', 'uP2', 'uP3', 'uAcc', 'uCol', 'uCol2', 'uMisc', 'uFR', 'uA', 'uTime', 'uFace', 'uSign', 'uSh', 'uSM', 'uK0', 'uK1', 'uK2']) { const l = gl.getUniformLocation(p, n); if (l !== null) u[n] = l; }
      return (this.prog[key] = { p, u, frame: -1 });
    }
    upload(m) {
      const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.f, gl.STATIC_DRAW);
      if (m.rope) { gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 40, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 40, 28); }
      else if (m.cloth) { gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); }
      else { gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 32, 24); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 32, 28); }
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
      return { vao, n: m.idx.length, kind: m.rope ? 'rope' : m.cloth ? 'cloth' : 'rigid' };
    }
    setFace(src, w, h) {
      const gl = this.gl; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.face); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
      if (!this.faceReady) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); this.faceReady = true; }
    }
    // tulisan papan kayu: tekstur keempat, dengan penghalus supaya tetap tajam saat kecil
    setSign(src) {
      const gl = this.gl; gl.activeTexture(gl.TEXTURE4); if (!this.signT) this.signT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.signT); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE0); }
    use(pr, sc, it) {
      const gl = this.gl, u = pr.u; if (this.cur !== pr) { gl.useProgram(pr.p); this.cur = pr; }
      if (pr.frame !== this.frame) { pr.frame = this.frame;
        pr.v = null; pr.c = null; if (u.uLVP) gl.uniformMatrix4fv(u.uLVP, false, sc.lvp);
        if (u.uL) gl.uniform3fv(u.uL, sc.light); if (u.uHC) gl.uniform3fv(u.uHC, sc.hc);
        const P = sc.pal; if (u.uP0) gl.uniform3fv(u.uP0, P[0]); if (u.uP1) gl.uniform3fv(u.uP1, P[1]); if (u.uP2) gl.uniform3fv(u.uP2, P[2]); if (u.uP3) gl.uniform3fv(u.uP3, P[3]); if (u.uAcc) gl.uniform3fv(u.uAcc, P[4]);
        if (u.uFR) gl.uniform4fv(u.uFR, sc.faceRect); if (u.uTime) gl.uniform1f(u.uTime, sc.time);
        if (u.uNodes) gl.uniform1i(u.uNodes, 0); if (u.uFace) gl.uniform1i(u.uFace, 1); if (u.uSh) gl.uniform1i(u.uSh, 2); if (u.uSign) gl.uniform1i(u.uSign, 4); if (u.uSM) { const k = 1024 / this.SS; gl.uniform4f(u.uSM, 1.35 / this.SS, 0.0022 * k, 2.3 / 1024, 0.0026 * k); } }
      // benda yang jauh dari Rona (boneka yang ditarik) punya kamera yang ikut bergeser, jadi bentuknya tidak melar
      const vm = it.vp || sc.vp, cm = it.cam || sc.cam; if (pr.v !== vm) { pr.v = vm; if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, vm); } if (pr.c !== cm) { pr.c = cm; if (u.uCam) gl.uniform3fv(u.uCam, cm); }
      if (u.uB0) gl.uniformMatrix4fv(u.uB0, false, it.b0 || ID); if (u.uB1) gl.uniformMatrix4fv(u.uB1, false, it.b1 || it.b0 || ID);
      if (u.uCol) gl.uniform4fv(u.uCol, it.col || ONE); if (u.uCol2) gl.uniform4fv(u.uCol2, it.col2 || ONE); if (u.uMisc) gl.uniform4fv(u.uMisc, it.misc || ZERO);
      if (u.uK0) { const k = it.k || KZ; gl.uniform4fv(u.uK0, k[0]); if (u.uK1) gl.uniform4fv(u.uK1, k[1]); if (u.uK2) gl.uniform4fv(u.uK2, k[2]); }
      if (u.uGrid) gl.uniform4iv(u.uGrid, it.grid); if (u.uClo) gl.uniform4fv(u.uClo, it.clo || ZERO);
      if (u.uA) gl.uniform1f(u.uA, (it.alpha === undefined ? 1 : it.alpha) * sc.alpha);
    }
    // ukuran peta bayangan: 1024 biasanya, 512 di komputer tanpa kartu grafis
    shSize(n) { if (n === this.SS || !(n > 0)) return; const gl = this.gl; this.SS = n; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.sm); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, n, n, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); gl.bindTexture(gl.TEXTURE_2D, null); }
    draw(it) { const gl = this.gl; gl.bindVertexArray(it.geo.vao); gl.drawElements(gl.TRIANGLES, it.n || it.geo.n, gl.UNSIGNED_INT, 0); }
    render(sc, items) {
      const gl = this.gl; this.frame = (this.frame || 0) + 1; this.cur = null;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.NW, this.NH, gl.RGBA, gl.FLOAT, this.nodes);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.face);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      // 1. bayangan
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
      { gl.bindFramebuffer(gl.FRAMEBUFFER, this.sfb); /* selalu diperbarui tiap gambar: bayangan yang tertinggal membuat rambut berkedip gelap terang */ gl.viewport(0, 0, this.SS, this.SS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.colorMask(false, false, false, false); gl.disable(gl.CULL_FACE);
        for (const it of items) if (it.cast) { this.use(this.program(it.geo.kind, 'shadow', 'SHADOW'), sc, it); this.draw(it); } }
      gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, this.target); gl.viewport(0, 0, this.w, this.h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, this.sm);
      // bersembunyi di belakang jendela: bagian di bawah tepi jendela tidak digambar, kecuali husky (it.free)
      const cy = sc.clip > 0 ? Math.round(sc.clip * this.h) : 0; let cOn = false; const cut = (it) => { const w = !it.free; if (w === cOn) return; cOn = w; if (w) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, cy, this.w, Math.max(this.h - cy, 0)); } else gl.disable(gl.SCISSOR_TEST); };
      // kalau sedang kamuflase, isi dulu kedalamannya supaya bagian dalam tidak tembus
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (sc.alpha < 0.995) { gl.colorMask(false, false, false, false); for (const it of items) if (!it.blend) { if (cy) cut(it); if (it.two) gl.disable(gl.CULL_FACE); this.use(this.program(it.geo.kind, it.mat, it.defs || ''), sc, it); this.draw(it); if (it.two) gl.enable(gl.CULL_FACE); } gl.colorMask(true, true, true, true); }
      // 2. badan
      for (const it of items) { if (it.blend) continue; if (cy) cut(it);
        if (it.a2c) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (it.two) gl.disable(gl.CULL_FACE);
        this.use(this.program(it.geo.kind, it.mat, it.defs || ''), sc, it); this.draw(it);
        if (it.a2c) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (it.two) gl.enable(gl.CULL_FACE); }
      // 3. garis tepi (kulit luar terbalik)
      if (sc.alpha > 0.6) { gl.cullFace(gl.FRONT); for (const it of items) if (it.line) { if (cy) cut(it); const d = 'OUTLINE' + (it.mat === 'hair' ? (it.defs ? ' HAIR ' + it.defs : ' HAIR') : it.mat === 'skirt' ? ' SKIRT' : ''); const pr = this.program(it.geo.kind, 'outline', d); this.use(pr, sc, it); gl.uniform4f(pr.u.uOut, sc.lineW * (it.lw || 1), 0, 0, 0); gl.uniform4fv(pr.u.uCol, it.line); this.draw(it); } gl.cullFace(gl.BACK); }
      // 4. tembus pandang: mata terlihat samar di balik poni, benang, gelembung
      gl.depthMask(false);
      for (const it of items) if (it.blend) { if (cy) cut(it); if (it.through) gl.depthFunc(gl.GREATER); if (it.two) gl.disable(gl.CULL_FACE); this.use(this.program(it.geo.kind, it.mat, it.defs || ''), sc, it); this.draw(it); if (it.through) gl.depthFunc(gl.LEQUAL); if (it.two) gl.enable(gl.CULL_FACE); }
      if (cOn) gl.disable(gl.SCISSOR_TEST); gl.depthMask(true); gl.bindVertexArray(null);
    }
  }
  const ID = M.ident(), ONE = [1, 1, 1, 1], ZERO = [0, 0, 0, 0], KZ = [ONE, ONE, ONE];
  R.Engine = Engine;
})();
