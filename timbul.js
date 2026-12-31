/* Lukisan jadi benda 3D, dengan teknik "lapisan cat terpisah".
   1. Siluet lukisan digembungkan (TEBAL) atau dirangkai dari tampak depan + samping, jadi punya volume betulan.
   2. Cahaya dihitung ulang dari bentuknya, jadi berubah waktu bendanya berputar.
   3. Bagian terang lukisan digambar sekali lagi, melayang sedikit di depan permukaan. Waktu dilihat miring, sapuan catnya bergeser sendiri. */
let TM = []; const AIR = { value: -999 }; // tinggi muka laut, badan kaiju di bawahnya nggak digambar
function timbulMat(maps) {
  const vs = `attribute vec2 aW;attribute vec3 aN;uniform float uT,uCurve,uDrop;varying vec2 u;varying float vD,vG;varying vec3 vN,vW;
  void main(){u=uv;vG=aW.y;vec3 p=position;
  #ifdef LAPIS
  p+=aN*vec3(.7,.7,1.)*aW.x;
  #endif
  vec4 w=modelMatrix*vec4(p,1.);vN=mat3(modelMatrix)*aN;float d=max(0.,-w.z);vW=w.xyz;w.y-=d*d*uDrop;w.x+=d*d*uCurve;vD=d;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const fs = `precision highp float;varying vec2 u;varying float vD,vG;varying vec3 vN,vW;uniform sampler2D uMap;uniform vec3 uTint,uFog,uSun;uniform float uNight,uT,uAir;${NOISE}${FOGF}
  float lum(vec3 c){return dot(c,vec3(.35,.5,.15));}
  void main(){if(vD>120.&&vW.y<uAir+sin(vW.x*.55+uT*1.4)*.35)discard;${LAMP} vec4 c=texture2D(uMap,u);float a=clamp((c.a-.45)/max(fwidth(c.a),.02)+.5,0.,1.);if(a<.08)discard;
  vec3 n=normalize(vN);float nl=dot(n,normalize(uSun+vec3(0.,0.,.5)));vec2 g=gl_FragCoord.xy;
  #ifdef LAPIS
  float d=lum(c.rgb)-lum(texture2D(uMap,u,4.5).rgb);a*=smoothstep(.05,.09,d)*step(vD,60.);if(a<.08)discard;vec3 q=c.rgb*1.05+.012;
  #else
  vec3 q=c.rgb;
  #endif
  float b=vn(u*vec2(900.,260.))*.5+vn(u*vec2(300.,1100.))*.5, s=nl+(b-.5)*.22;
  q*=mix(vec3(.60,.62,.80),vec3(1.),smoothstep(.12,.30,s))*mix(.9,1.06,smoothstep(.62,.74,s));
  vec2 h=fract(g/4.5)-.5;if(s>.10&&s<.30&&dot(h,h)<.07)q*=1.16; /* titik raster di batas bayangan */
  float glow=step(.5,vG);q*=mix(mix(uTint,vec3(1.),glow*.75),vec3(1.),0.);
  q=mix(q,c.rgb*vec3(1.05,.96,.8),lamp*.85);q+=uH*vec3(.10,.22,.34)*pow(1.-abs(n.z),2.)*.8;
  gl_FragColor=vec4(mix(q,uFog,mix(smoothstep(70.,270.,vD)*.55,FOG(vD)*(1.-glow*.4),uH)),a);}`;
  TM = maps.map(m => ['', 'LAPIS'].map(k => new THREE.ShaderMaterial({ defines: k ? { LAPIS: 1 } : {}, uniforms: Object.assign({ uMap: m, uAir: AIR }, G), side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: vs, fragmentShader: fs })))
}
const TBL = {}; const tebal = n => TBL[n] ||= (([w, h, s]) => { const b = atob(s); return { w, h, z: Array.from(b, c => c.charCodeAt(0) / 255) } })(TEBAL[n]);
class Pahat {
  constructor(off = .06) { this.P = []; this.U = []; this.N = []; this.W = []; this.off = off }
  /* jala titik: rows[j][i] = [sx, sy, x, y, z], sx/sy = titik di lukisan (0..1) */
  net(n, R, o = {}) {
    const [X, Y, W, H, at] = SPR[n], [AW, AH] = ATL[at]; this.at = at; const h = R.length, w = R[0].length, p = (j, i) => R[Math.min(h - 1, Math.max(0, j))][Math.min(w - 1, Math.max(0, i))];
    const N = R.map((r, j) => r.map((_, i) => { if (o.n) return o.n; const a = p(j, i + 1), b = p(j, i - 1), c = p(j - 1, i), d = p(j + 1, i); _x.set(a[2] - b[2], a[3] - b[3], a[4] - b[4]); _y.set(c[2] - d[2], c[3] - d[3], c[4] - d[4]); _z.crossVectors(_x, _y).normalize(); return [_z.x, _z.y, _z.z] }));
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) for (const [q, k] of [[j + 1, i], [j + 1, i + 1], [j, i + 1], [j + 1, i], [j, i + 1], [j, i]]) { const v = R[q][k]; this.P.push(v[2], v[3], v[4]); this.U.push((X + 1 + v[0] * (W - 2)) / AW, (Y + 1 + v[1] * (H - 2)) / AH); this.N.push(...N[q][k]); this.W.push(this.off * (o.lay ?? 1), o.glow ? 1 : 0) } return this
  }
  /* gambar tampak depan yang digembungkan setebal D meter */
  relief(n, W, D, { x = 0, y = 0, z = 0, H, glow, zf, v0 = 0 } = {}) { const t = tebal(n), h = H || W / asp(n), R = []; for (let j = 0; j <= t.h; j++) { const r = []; for (let i = 0; i <= t.w; i++) { const u = i / t.w, v = v0 + (1 - v0) * j / t.h; r.push([u, v, x + (u - .5) * W, y + (1 - v) * h, z + t.z[j * (t.w + 1) + i] * D + (zf ? zf(u, v) : 0)]) } R.push(r) } return this.net(n, R, { glow }) }
  mesh() { const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', this.P, 3); f('uv', this.U, 2); f('aN', this.N, 3); f('aW', this.W, 2); const G3 = new THREE.Group(); for (const m of TM[this.at]) { const k = new THREE.Mesh(g, m); k.frustumCulled = false; G3.add(k) } return G3 }
}
const GEO3 = {};
class Tiga {
  constructor(key, f, D) { const p = new Pahat(); f(p); this.root = new THREE.Group(); this.body = p.mesh(); this.root.add(this.body); if (D) { const d = new Cards(); D(d); shadowOf(this, d, p.at ? dapMat2 : dapMat) } }
}
const tiga = (n, W, D, o = {}) => new Tiga(n, p => { p.off = o.off ?? W * .035; p.relief(n, W, D, o) }, o.noShadow ? 0 : d => d.shade(n, o.x || 0, .04, W, o.H));
/* truk bak: tampak depan ditempel ke lekuk kabin, tampak samping ke dinding kiri-kanan */
function mkTruk() {
  const u = .0066, H = 648, F = 352, S = 644, C = 174, Z = 1.5, y = s => (H - s) * u, zz = s => Z - s * u;
  const p = (sx, sy, z, hw) => [sx / F, sy / H, (sx - C) * u, y(sy), zz(z)], span = (a, b, n = 6) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  return new Tiga('truk', K => { K.off = .05;
    const cab = [[261, 68, 280, 122], [270, 60, 290, 104], [340, 47, 303, 66], [406, 34, 316, 29], [414, 27, 321, 20], [470, 26, 322, 15], [512, 25, 323, 14], [522, 24, 324, 5], [584, 26, 322, 6]];
    K.net('tk_d', cab.map(([sy, a, b, z]) => span(a, b, 8).map((sx, i) => { const e = Math.abs(i / 4 - 1); return p(sx, sy, z + e ** 4 * 14) })));
    K.net('tk_d', [582, 647].map(sy => span(24, 324, 2).map(sx => p(sx, sy, 104))));
    for (const [a, b] of [[0, 32], [318, 352]]) K.net('tk_d', [358, 412].map(sy => span(a, b, 1).map(sx => p(sx, sy, 58))));
    K.net('tk_d', [0, 90, 180, 268].map(sy => span(18, 330, 3).map(sx => p(sx, sy, 274))));
    const hw = (sx, sy) => sx < 268 && sy < 412 ? lerp(147, 106, (412 - sy) / 150) : sy > 584 ? 143 : 147;
    for (const s of [-1, 1]) { const q = (sx, sy) => [sx / S, sy / H, s * hw(sx, sy) * u, y(sy), zz(sx)]; K.net('tk_s', [261, 330, 412, 500, 584, 647].map(sy => [0, 90, 180, 267].map(sx => q(sx, sy))), { n: [s * .94, .28, .2] }); K.net('tk_s', [0, 180, 412, 584, 647].map(sy => [268, 400, 520, 644].map(sx => q(sx, sy))), { n: [s * .94, .28, .2] }) }
    const flat = (n, w, h, [a, b, c, d], hwx, z0, z1, Y) => K.net(n, [[z1, b], [z0, d]].map(([z, v]) => [[a, -1], [c, 1]].map(([k, s]) => [k / w, v / h, s * hwx * u, Y, zz(z)])), { n: [0, 1, .1] });
    flat('tk_d', F, H, [90, 424, 250, 440], 108, 116, 270, y(262)); flat('tk_d', F, H, [190, 128, 290, 150], 146, 274, 640, y(184)) // atap kabin, tutup muatan
  }, D => { const z0 = Z, z1 = Z - S * u, h = 3.4, x = -.95; D.quad('tk_s', [x, .03, z1], [x, .03, z0], [x + h * SUNX + 1.9, .03, z0 + h * SUNZ], [x + h * SUNX + 1.9, .03, z1 + h * SUNZ], { flat: 1, flip: 1 }) })
}
/* motor pos: relief depan bertingkat + badan samping + kotak surat */
function mkMotor() {
  const u = .00306, H = 702, F = 318, S = 698, Z = .95, C = 156, y = s => (H - s) * u, zz = s => Z - s * u;
  return new Tiga('motor', K => { K.off = .025; const t = tebal('mt_d'), n = 30, m = 44, R = [];
    const dep = (sx, sy) => { const d = Math.abs(sx - C); if (d < 26 && sy > 505) return 40 + (sy < 600 ? 0 : 0); if (d < 44 && sy > 452) return 70; if (sy > 350 && d < 90 - (sy > 560 ? (sy - 560) * .25 : 0)) return 205; if (sy > 272 && sy < 356 && d < 62) return 188; if (sy > 270 && sy < 330) return 262; if (sy > 200 && sy < 270 && d > 105) return 256; if (sy < 145) return 352; if (sy < 272) return 385; return 330 };
    for (let j = 0; j <= m; j++) { const r = []; for (let i = 0; i <= n; i++) { const a = i / n, b = j / m, sx = a * F, sy = b * H; let z = 0; for (const [dx, dy] of [[0, 0], [5, 0], [-5, 0], [0, 6], [0, -6]]) z += dep(sx + dx, sy + dy) / 5; const q = t.z[Math.round(b * t.h) * (t.w + 1) + Math.round(a * t.w)]; r.push([a, b, (sx - C) * u, y(sy), zz(z) + q * .12]) } R.push(r) } K.net('mt_d', R);
    for (const s of [-1, 1]) K.net('mt_s', [0, 200, 420, 702].map(sy => [0, 230, 460, 698].map(sx => [sx / S, sy / H, s * (sy > 420 ? .05 : .16), y(sy), zz(sx)])), { n: [s * .92, .3, .25] });
    const hb = 100, b0 = 499, b1 = 692, t0 = 216, t1 = 428; for (const s of [-1, 1]) K.net('mt_s', [t0, t1].map(sy => [b0, b1].map(sx => [sx / S, sy / H, s * hb * u, y(sy), zz(sx)])), { n: [s * .92, .3, .25] });
    const red = [540, 300, 620, 360], f = (P, nn) => K.net('mt_s', P.map((r, j) => r.map((v, i) => [red[i * 2] / S, red[1 + j * 2] / H, ...v])), { n: nn, lay: 0 }); const X = hb * u; f([[[-X, y(t0 + 6), zz(b0)], [X, y(t0 + 6), zz(b0)]], [[-X, y(t1), zz(b0)], [X, y(t1), zz(b0)]]], [0, .3, .95]); f([[[-X, y(t0 + 4), zz(b1 - 20)], [X, y(t0 + 4), zz(b1 - 20)]], [[-X, y(t0 + 4), zz(b0)], [X, y(t0 + 4), zz(b0)]]], [0, 1, .1])
  }, D => { const h = 2, x = -.1; D.quad('mt_s', [x, .03, zz(S)], [x, .03, zz(0)], [x + h * SUNX, .03, zz(0) + h * SUNZ], [x + h * SUNX, .03, zz(S) + h * SUNZ], { flat: 1, flip: 1 }) })
}

/* kaki kaiju: telapak dari lukisan, betisnya disambung ke atas sampai keluar layar dengan mencerminkan potongan sisik yang sama, makin atas makin besar */
function mkKaki() {
  const W = 7, D = 2.7, H = W / asp('kaki'), t = tebal('kaki'), at = v => { const y = clamp(v) * t.h, j = Math.min(t.h - 1, Math.floor(y)), f = y - j; return i => lerp(t.z[j * (t.w + 1) + i], t.z[(j + 1) * (t.w + 1) + i], f) };
  const r = new Tiga('kaki', K => { K.off = .1; for (const d of [D, -D]) { K.relief('kaki', W, d, { glow: 1, v0: .05 });
    const R = []; let y = H * .95, s = 1; const A = .05, B = .4, n = 5, row = v => { const z = at(v); R.push(Array.from({ length: t.w + 1 }, (_, i) => [i / t.w, v, (i / t.w - .5) * W * s, y, z(i) * d * s])) }; row(A);
    for (let k = 0; k < 11; k++) for (let q = 1; q <= n; q++) { y += (B - A) / n * H * s; s = 1 + Math.pow(Math.max(0, y - H) / 40, .8) * 1.5; row(k % 2 ? lerp(B, A, q / n) : lerp(A, B, q / n)) } K.net('kaki', R.reverse(), { glow: 1 }) } });
  /* bayangan peringatan di aspal, lalu retakan setelah kakinya mendarat */
  const g = new THREE.PlaneGeometry(9.4, 9.4, 1, 8); g.rotateX(-Math.PI / 2);
  r.jejak = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uCurve: G.uCurve, uDrop: G.uDrop, uA: { value: 0 }, uR: { value: 0 }, uG: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    vertexShader: 'uniform float uCurve,uDrop;varying vec2 q;void main(){q=uv*2.-1.;vec4 w=modelMatrix*vec4(position,1.);float d=max(0.,-w.z);w.y+=.05-d*d*uDrop;w.x+=d*d*uCurve;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `precision highp float;varying vec2 q;uniform float uA,uR,uG;float h(float n){return fract(sin(n*91.7)*437.5);}
    void main(){float r=length(q),a=atan(q.y,q.x);float e=.72+.05*sin(a*9.)+.03*sin(a*17.);float m=smoothstep(e,e-.12*(1.+2.*(1.-uA)),r)*.72*uA;vec3 c=vec3(.03,.04,.07);
    float ring=smoothstep(.05,.02,abs(r-e-.03))*uA*(1.-uR)*(.55+.45*sin(uG*16.));c=mix(c,vec3(1.,.36,.12),ring);m=max(m,ring*.95);
    float n=13.,k=a/6.2832*n+sin(r*13.)*.16+sin(r*29.)*.06,i=floor(k);float cr=smoothstep(.10*(1.05-r),0.,abs(fract(k)-.5)*r)*step(r,.55+.45*h(i))*uR;m=max(m,cr*.9);
    gl_FragColor=vec4(c,m);}` })); r.jejak.frustumCulled = false; r.jejak.renderOrder = 3; r.root.add(r.jejak); return r
}
