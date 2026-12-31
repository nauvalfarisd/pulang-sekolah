/* Papan bergambar: semua pohon, rumah, dan rintangan adalah lukisan di papan datar yang berdiri di dunia 3D. Satu atlas untuk semuanya. */
const ATL = [[4096, 2048], [4096, 2048], [1536, 1024]]; // ukuran atlas: dunia, benda 3D, baju
const pic = async n => { const s = atob(PIC[n]), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return createImageBitmap(new Blob([a], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) };
const picTex = async (n, o = {}) => { const t = new THREE.Texture(await pic(n)); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = false; Object.assign(t, o); t.needsUpdate = true; return t };
const asp = n => SPR[n][2] / SPR[n][3];
let MIP, cardMat, dapMat, dapMat2;
async function loadArt() {
  const mip = MIP = { minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 }, [atl, atl2, road, ...sky] = await Promise.all([picTex('atlas', mip), picTex('atlas2', mip), picTex('aspal', { ...mip, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), ...[0, 1, 2, 3, 4, 5, 6].map(i => picTex('latar' + i, { wrapS: THREE.MirroredRepeatWrapping, generateMipmaps: false, minFilter: THREE.LinearFilter }))]);
  G.uRoad.value = road; SKY.tex = sky; const map = { value: atl }, map2 = { value: atl2 };
  const vs = `attribute vec2 aW;uniform float uT,uCurve,uDrop;varying vec2 u;varying float vD,vY;varying vec3 vW;
  void main(){u=uv;vY=aW.y;mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
  m=m*instanceMatrix;
  #endif
  vec4 w=m*vec4(position,1.);float a=sin(uT*1.6+position.x*.7+position.z*.35)+.4*sin(uT*3.9+position.x*1.3);w.x+=a*aW.x;float d=max(0.,-w.z);vW=w.xyz;w.y-=d*d*uDrop;w.x+=d*d*uCurve;vD=d;gl_Position=projectionMatrix*viewMatrix*w;}`;
  cardMat = new THREE.ShaderMaterial({ uniforms: Object.assign({ uMap: map }, G), side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: vs, fragmentShader: `precision highp float;varying vec2 u;varying float vD,vY;varying vec3 vW;uniform sampler2D uMap;uniform vec3 uTint,uFog;uniform float uNight;${FOGF}
  void main(){${LAMP}vec4 c=texture2D(uMap,u);float a=clamp((c.a-.45)/max(fwidth(c.a),.02)+.5,0.,1.);if(a<.08)discard;
  vec3 q=c.rgb;float glow=step(1.5,vY);float y=vY-glow*2.;vec3 t=mix(uTint,vec3(1.),glow*uNight);t=mix(t,vec3(1.),smoothstep(.0,.05,-y)*.55);
  float lam=smoothstep(.62,.9,min(c.r,c.g))*smoothstep(.02,.3,c.r-c.b)*uNight*glow;q*=t*(.80+.20*smoothstep(0.,.35,abs(y)));q+=lam*.18;vec3 api=vec3(.35,.78,1.)*dot(q,vec3(.5,.4,.2))*1.5;q=mix(q,api,uH*glow*smoothstep(.15,.35,c.r-c.b)*step(.5,c.r));q=mix(q,c.rgb*vec3(1.,.92,.76)*.95,lamp*.8);
  gl_FragColor=vec4(mix(q,uFog,mix(smoothstep(70.,270.,vD)*.55,FOG(vD),uH)),a);}` });
  dapMat = new THREE.ShaderMaterial({ uniforms: Object.assign({ uMap: map }, G), side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp, vertexShader: vs, fragmentShader: `precision highp float;varying vec2 u;varying float vD;uniform sampler2D uMap;uniform float uNight;void main(){float a=texture2D(uMap,u).a;if(a<.4)discard;gl_FragColor=vec4(.08,.12,.32,.52*(1.-uNight*.35)*(1.-smoothstep(60.,230.,vD)));}` });
  dapMat2 = dapMat.clone(); dapMat2.uniforms = Object.assign({ uMap: map2 }, G); timbulMat([map, map2])
}
const SUNX = .62, SUNZ = -.42; // arah jatuh bayangan
class Cards {
  constructor() { this.P = []; this.U = []; this.W = [] }
  quad(n, A, B, C, D, o = {}) { // kiri bawah, kanan bawah, kanan atas, kiri atas
    const [x, y, w, h, at] = SPR[n], [AW, AH] = ATL[at], e = 1, u0 = (x + e) / AW, u1 = (x + w - e) / AW, v0 = (y + e) / AH, v1 = (y + h - e) / AH, L = o.flip ? u1 : u0, R = o.flip ? u0 : u1, sw = o.sway || 0, g = o.glow ? 2 : 0, s = o.act ? -1 : 1;
    const q = [[A, L, v1, 0], [B, R, v1, 0], [C, R, v0, 1], [D, L, v0, 1]]; for (const k of [0, 1, 2, 0, 2, 3]) { const [p, a, b, t] = q[k]; this.P.push(...p); this.U.push(a, b); this.W.push(t * sw, o.flat ? 1 : g + s * (t || .001)) } return this
  }
  /* berdiri: x tengah, y dasar; h kosong = ikut bentuk lukisan */
  add(n, x, y, z, w, h, o = {}) { h ||= w / asp(n); const c = Math.cos(o.yaw || 0) * w / 2, s = Math.sin(o.yaw || 0) * w / 2, l = o.lean || 0; return this.quad(n, [x - c, y, z + s], [x + c, y, z - s], [x + c, y + h, z - s + l], [x - c, y + h, z + s + l], o) }
  /* sejajar jalan, menghadap jalan. z0 = ujung dekat */
  side(n, x, y, z0, len, h, o = {}) { const l = (o.tilt || 0) * Math.sign(x); return x < 0 ? this.quad(n, [x, y, z0], [x, y, z0 - len], [x + l, y + h, z0 - len], [x + l, y + h, z0], o) : this.quad(n, [x, y, z0 - len], [x, y, z0], [x + l, y + h, z0], [x + l, y + h, z0 - len], o) }
  /* bayangan: lukisan yang sama direbahkan di aspal */
  shade(n, x, z, w, h, o = {}) { h ||= w / asp(n); const dx = h * SUNX, dz = h * SUNZ; return this.quad(n, [x - w / 2, .03, z], [x + w / 2, .03, z], [x + w / 2 + dx, .03, z + dz], [x - w / 2 + dx, .03, z + dz], { ...o, flat: 1 }) }
  flat(n, x, z, w, d, rot = 0) { const c = Math.cos(rot), s = Math.sin(rot), q = (a, b) => [x + (a * c * w - b * s * d) / 2, .03, z + (a * s * w + b * c * d) / 2]; return this.quad(n, q(-1, 1), q(1, 1), q(1, -1), q(-1, -1), { flat: 1 }) }
  build() { if (!this.P.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(this.W, 2)); return g }
}
/* benda bergerak: papan + bayangannya */
class Spr {
  constructor(f) { const K = new Cards(), D = new Cards(); f(K, D); this.root = new THREE.Group(); this.body = new THREE.Mesh(K.build(), cardMat); this.root.add(this.body); this.body.frustumCulled = false; shadowOf(this, D, dapMat) }
}
const shadowOf = (o, D, mat) => { const d = D.build(); if (!d) return; o.shadow = new THREE.Mesh(d, mat); o.shadow.renderOrder = 2; o.shadow.frustumCulled = false; o.root.add(o.shadow) };
