/* Mesin gambar: satu shader toon untuk semua benda + pembuat bentuk.
   Trik ringan: warna di vertex (tanpa tekstur), bayangan = salinan digepengkan (planar shadow),
   garis tepi = salinan dibesarkan & dibalik, satu karakter = satu mesh dengan "tulang". */
THREE.ColorManagement.enabled = false;
const V3 = THREE.Vector3, M4 = THREE.Matrix4, rad = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) };
function RNG(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

const G = {
  uT: { value: 0 }, uCurve: { value: 0 }, uDrop: { value: .0007 },
  uSun: { value: new V3(-.5, .8, .45).normalize() },
  uLit: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(.55, .62, .85) },
  uFog: { value: new THREE.Color('#bfe3f7') }, uTint: { value: new THREE.Color(1, 1, 1) }, uNight: { value: 0 }, uH: { value: 0 }, uLamp: { value: new THREE.Vector4(0, 0, 0, 0) }, uRoad: { value: null }
};
const NOISE = `
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
/* kabut (lebih tebal saat seram) dan sorot lampu sepeda, dipakai semua shader */
const FOGF = `
uniform float uH; uniform vec4 uLamp;
float FOG(float d){return smoothstep(mix(70.,12.,uH),mix(250.,135.,uH),d)*mix(.8,.97,uH);}`;
const LAMP = 'float ld=max(0.,-vW.z-1.4),lamp=uLamp.w*smoothstep(50.,10.,ld)*smoothstep(0.,2.2,ld)*smoothstep(1.,.25,abs(vW.x-uLamp.x)/(.35+ld*.24));';
const VERT = `
attribute vec3 color; attribute vec3 aSm; attribute vec2 aKB;
uniform float uT,uCurve,uDrop; uniform vec3 uSun;
#ifdef BONES
uniform mat4 uBones[BONES];
#endif
#ifdef OUTLINE
uniform float uOut;
#endif
varying vec3 vC,vN,vL,vW; varying float vK,vD;
void main(){
  mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
  m=m*instanceMatrix;
  #endif
  #ifdef BONES
  m=m*uBones[int(aKB.y+.5)];
  #endif
  vec4 w=m*vec4(position,1.);
  vK=aKB.x; vL=position; vC=color; vN=mat3(m)*normal;
  if(vK>.5&&vK<1.5){ float a=sin(uT*1.9+position.z*.6+position.x*.4)+.5*sin(uT*3.7+position.z*1.9); w.x+=a*.05; w.y+=a*.02; }
  #ifdef SHADOW
  float hy=max(w.y,0.); w.x+=hy*-uSun.x/uSun.y; w.z+=hy*-uSun.z/uSun.y; w.y=.035;
  #endif
  #ifdef OUTLINE
  float dc=distance(w.xyz,cameraPosition); w.xyz+=normalize(mat3(m)*aSm)*uOut*clamp(dc*.11,.5,9.);
  #endif
  float d=max(0.,-w.z); vW=w.xyz; w.y-=d*d*uDrop; w.x+=d*d*uCurve; vD=d;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const FRAG = `
precision highp float;
uniform vec3 uSun,uLit,uShade,uFog; uniform float uNight,uT; uniform sampler2D uRoad;
#ifdef OUTLINE
uniform vec3 uInk;
#endif
varying vec3 vC,vN,vL,vW; varying float vK,vD;
${NOISE}${FOGF}
void main(){
  float f=FOG(vD); ${LAMP}
  if(vK>6.5&&uH<.5)discard;
  #ifdef SHADOW
  gl_FragColor=vec4(.09,.13,.33,.62*(1.-f)*(1.-uNight*.5)); return;
  #endif
  #ifdef OUTLINE
  gl_FragColor=vec4(mix(uInk,uFog,f),1.); return;
  #endif
  float nl=dot(normalize(vN),uSun); vec3 c=vC;
  if(vK<.5||(vK>4.5&&vK<6.5)){
    vec3 sh=uShade;
    if(vK>5.5) sh=mix(vec3(.80,.63,.50),uShade,.25);
    else if(vK>4.5){ vec3 q=texture2D(uRoad,vL.zx*vec2(.1,.189)).rgb*.62+texture2D(uRoad,vL.zx*vec2(.05,.0943)+.37).rgb*.38; c*=q*1.95; }
    else { float n=vn(vL.xy*.7+vL.zz*.5)*.6+vn(vL.zy*2.3+vL.x)*.4; c*=.94+.12*n; }
    float s=smoothstep(.0,.06,nl); c*=mix(sh,uLit,s);
  } else if(vK<1.5){
    float n=vn(vL.zy*2.6+vL.x*1.7)+.5*vn(vL.xz*6.);
    float q=nl+(n-.75)*.75; float s=smoothstep(.08,.13,q); c*=mix(uShade*.94,uLit,s);
    c=mix(c,c*vec3(1.22,1.16,.86)+.02,smoothstep(.74,.78,q)*.75);
  } else if(vK>6.5){ c*=.8+.2*sin(uT*3.+vL.z);
  } else if(vK<2.5){ /* menyala, tanpa cahaya */
  } else if(vK<3.5){ /* jendela */
    float g=step(.0,sin((vL.y+vL.z*.7)*2.2)); vec3 day=c*(uLit*.86+.12*g); vec3 on=vec3(1.,.84,.47)*(.92+.08*g);
    float lit=step(.28,h2(floor(vL.zy*.45)+floor(vL.x*.3))); c=mix(day,mix(c*uShade*.6,on,lit),uNight);
  } else { /* rumput / tanah */
    float n=vn(vL.xz*.8)*.5+vn(vL.xz*vec2(3.7,2.6))*.5; c*=mix(uShade,uLit,smoothstep(.0,.06,nl));
    c*=mix(.84,1.,smoothstep(.2,.7,n)); c=mix(c,c*vec3(1.16,1.1,.86),smoothstep(.6,.8,n));
  }
  if(vK<1.5||vK>2.5)c=mix(c,vC*vec3(1.,.9,.72)*(vK>4.5&&vK<5.5?.82:.9),lamp*.75);
  gl_FragColor=vec4(mix(c,uFog,(vK>1.5&&vK<2.5)||vK>6.5?f*.4:f),1.);
}`;
function toon(mode, extra = {}, bones = 0) {
  const defines = {}; if (mode) defines[mode] = 1; if (bones) defines.BONES = bones;
  const m = new THREE.ShaderMaterial({ defines, vertexShader: VERT, fragmentShader: FRAG, uniforms: Object.assign({ uInk: { value: new THREE.Color('#1a1722') }, uOut: { value: .014 } }, G, extra) });
  if (mode === 'OUTLINE') m.side = THREE.BackSide; else if (mode !== 'SHADOW') m.side = THREE.DoubleSide;
  if (mode === 'SHADOW') Object.assign(m, { transparent: true, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  return m;
}
const MAT = { solid: toon(''), shadow: toon('SHADOW') };

/* ---------- bentuk dasar ---------- */
const SH = {
  box: (w, h, d, sz = 1) => new THREE.BoxGeometry(w, h, d, 1, 1, sz),
  cyl: (rt, rb, h, n = 10, hs = 1, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, hs, open),
  sph: (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b),
  tor: (r, t, a = 6, b = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc),
  cap: (r, l, a = 8, b = 3) => new THREE.CapsuleGeometry(r, l, b, a),
  cone: (r, h, n = 10) => new THREE.ConeGeometry(r, h, n),
  lat: (pts, n = 16) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n),
  ico: (r, d = 1) => new THREE.IcosahedronGeometry(r, d),
  ext: (pts, dep, bev = 0) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth: dep, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2 }); g.translate(0, 0, -dep / 2); return g }
};
const _c = new THREE.Color(), _d = new THREE.Color(), _e = new THREE.Euler(), _q = new THREE.Quaternion();
const mat = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => new M4().compose(new V3(...(p || [0, 0, 0])), _q.clone().setFromEuler(_e.set(...(r || [0, 0, 0]))), Array.isArray(s) ? new V3(...s) : new V3(s, s, s));

class Geo {
  constructor() { this.P = []; this.N = []; this.S = []; this.C = []; this.K = []; this.H = []; this.K2 = new Cards(); this.D = new Cards() }
  /* o: c warna bawah, c2 warna atas, k jenis, p r s posisi/putar/skala, b tulang, cast bayangan, flat */
  add(geo, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(o.m || mat(o.p, o.r, o.s)); if (o.flat) g.computeVertexNormals();
    const p = g.attributes.position.array, n = g.attributes.normal.array, cnt = p.length / 3;
    const acc = {}, key = i => Math.round(p[i * 3] * 500) + ',' + Math.round(p[i * 3 + 1] * 500) + ',' + Math.round(p[i * 3 + 2] * 500);
    if (o.b !== undefined) for (let i = 0; i < cnt; i++) { const a = acc[key(i)] ||= [0, 0, 0]; a[0] += n[i * 3]; a[1] += n[i * 3 + 1]; a[2] += n[i * 3 + 2] }
    let y0 = 1e9, y1 = -1e9; for (let i = 0; i < cnt; i++) { y0 = Math.min(y0, p[i * 3 + 1]); y1 = Math.max(y1, p[i * 3 + 1]) }
    _c.set(o.c ?? '#fff'); _d.set(o.c2 ?? o.c ?? '#fff');
    for (let i = 0; i < cnt; i++) {
      const t = (p[i * 3 + 1] - y0) / (y1 - y0 || 1), s = o.b !== undefined ? acc[key(i)] : null;
      this.P.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); this.N.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
      if (s) this.S.push(s[0], s[1], s[2] || 1e-4); else this.S.push(0, 1, 0);
      this.C.push(lerp(_c.r, _d.r, t), lerp(_c.g, _d.g, t), lerp(_c.b, _d.b, t)); this.K.push(o.k || 0, o.b || 0);
      if (o.cast) this.H.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    } return this
  }
  tri(a, b, c, n, ca, cb, k = 0) { // segitiga lepas (daun, rumput)
    _c.set(ca); _d.set(cb);[a, b, c].forEach((v, i) => { const q = i < 2 ? _c : _d; this.P.push(...v); this.N.push(...n); this.S.push(0, 1, 0); this.C.push(q.r, q.g, q.b); this.K.push(k, 0) })
  }
  box(x, y, z, w, h, d, c, o = {}) { return this.add(SH.box(w, h, d, Math.max(1, Math.round(d / 4))), { c, p: [x, y + h / 2, z], ...o }) }
  strip(x0, y0, x1, y1, c, k = 4, z0 = 0, z1 = -40) { // pita jalan memanjang
    const n = Math.max(1, Math.round((z0 - z1) / 2)), nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny); _c.set(c);
    for (let i = 0; i < n; i++) {
      const a = lerp(z0, z1, i / n), b = lerp(z0, z1, (i + 1) / n);
      for (const v of [[x0, y0, a], [x1, y1, a], [x1, y1, b], [x0, y0, a], [x1, y1, b], [x0, y0, b]]) { this.P.push(...v); this.N.push(nx / l, ny / l, 0); this.S.push(0, 1, 0); this.C.push(_c.r, _c.g, _c.b); this.K.push(k, 0) }
    } return this
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', this.P, 3); f('normal', this.N, 3); f('aSm', this.S, 3); f('color', this.C, 3); f('aKB', this.K, 2); return g
  }
  buildShadow() { const g = new THREE.BufferGeometry(), z = new Float32Array(this.H.length); g.setAttribute('position', new THREE.Float32BufferAttribute(this.H, 3)); for (const n of ['normal', 'aSm', 'color']) g.setAttribute(n, new THREE.BufferAttribute(z, 3)); g.setAttribute('aKB', new THREE.BufferAttribute(new Float32Array(this.H.length / 3 * 2), 2)); return g }
}

/* satu karakter = 3 draw call (isi, garis tepi, bayangan) berapa pun jumlah bagiannya */
class Rig {
  constructor(geo, bones, o = {}) {
    this.root = new THREE.Group(); this.m = Array.from({ length: bones }, () => new M4()); const u = { uBones: { value: this.m }, uOut: { value: o.out ?? .009 } };
    if (o.ink) u.uInk = { value: new THREE.Color(o.ink) };
    this.body = new THREE.Mesh(geo, toon('', u, bones)); this.line = new THREE.Mesh(geo, toon('OUTLINE', u, bones)); this.shadow = new THREE.Mesh(geo, toon('SHADOW', u, bones)); this.shadow.renderOrder = 2;
    for (const k of [this.body, this.line, this.shadow]) { k.frustumCulled = false; this.root.add(k) }
  }
  set(i, p, r, s) { this.m[i].compose(new V3(...p), _q.setFromEuler(_e.set(...(r || [0, 0, 0]))), typeof s === 'number' ? new V3(s, s, s) : s ? new V3(...s) : new V3(1, 1, 1)); return this }
}
/* batang dari p ke q: bentuknya digambar turun dari titik 0 sepanjang -y */
const _x = new V3(), _y = new V3(), _z = new V3();
function seg(m, p, q, fwd) { _y.subVectors(p, q).normalize(); _z.copy(fwd); _x.crossVectors(_y, _z).normalize(); _z.crossVectors(_x, _y); m.makeBasis(_x, _y, _z).setPosition(p) }
function knee(a, b, l1, l2, pole) { const d = b.clone().sub(a); let L = d.length(); const mx = l1 + l2 - .002; if (L > mx) { d.multiplyScalar(mx / L); b.copy(a).add(d); L = mx } const u = d.normalize(), c = (l1 * l1 + L * L - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)); const w = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(); return a.clone().addScaledVector(u, c).addScaledVector(w, h) }
