/* Karakter dan rintangan: papan lukisan yang digerakkan. */
/* Pengendara: dua lukisan kayuhan (kaki kiri di bawah, kaki kanan di bawah). Tiap kaki digeser halus di shader, jadi 2 gambar terasa jalan terus. */
/* Baju: tiap baju satu lembar lukisan berisi 7 pose, dimuat waktu dipilih. */
const BAJU = [['seragam', 'Seragam', 'Rambut kuncir'], ['hujan', 'Jas hujan', 'Kepang dua'], ['cepol', 'Hoodie kucing', 'Cepol dua'], ['pantai', 'Liburan', 'Topi jerami'], ['rubah', 'Miko rubah', 'Rambut perak']];
/* m = meter per titik, x = posisi ban di tanah */
const POSE = { h_l: [.003364, 0], h_r: [.003364, 0], h_kick: [.003364, 0], h_jump: [.0032, .157], h_lean: [.00328, -.434, .125], h_slide: [.003364, .92], h_wave: [.003215, .61] };
class Hero {
  constructor() {
    this.g = new THREE.Group(); this.sway = new THREE.Group(); this.g.add(this.sway); this.ph = 0; this.pop = 1; this.now = ''; this.map = { value: null }; this.lib = {};
    const uni = o => Object.assign({}, G, { uMap: this.map }, o), v = cardMat.vertexShader.replace('attribute vec2 aW;', 'attribute vec2 aW;attribute float aL;uniform vec2 uLeg;').replace('vec4(position,1.);float a', 'vec4(position+vec3(0.,(aL<0.?uLeg.x:aL>0.?uLeg.y:0.)*smoothstep(.40,.24,-aW.y),0.),1.);float a');
    this.leg = { value: new THREE.Vector2() }; this.legM = new THREE.ShaderMaterial({ uniforms: uni({ uLeg: this.leg }), side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: v, fragmentShader: cardMat.fragmentShader }); this.stM = cardMat.clone(); this.stM.uniforms = uni(); this.shM = dapMat.clone(); this.shM.uniforms = uni();
    this.body = new THREE.Mesh(undefined, this.legM); this.shadow = new THREE.Mesh(undefined, this.shM); this.shadow.renderOrder = 2; this.body.frustumCulled = this.shadow.frustumCulled = false; this.sway.add(this.body); this.sg = new THREE.Group(); this.sg.add(this.shadow)
  }
  async wear(o) {
    if (!HERO[o]) o = 'seragam'; this.want = o; const L = this.lib[o] ||= { geo: this.shapes(o), tex: await picTex('baju_' + o, MIP) }; if (this.want !== o || !L.tex) return; this.geo = L.geo; this.map.value = L.tex; this.now = ''; this.outfit = o
  }
  shapes(o) {
    const out = {}; for (const n in POSE) { const [m, x0, fix] = POSE[n], [x, y, W, H, anc, pw, ph] = HERO[o][n], w = pw * m, h = ph * m, a = fix ?? anc, cx = x0 - (a - .5) * w; SPR['_' + n] = [x, y, W, H, 2]; const K = new Cards(), D = new Cards(); K.add('_' + n, cx, 0, 0, w, h, { act: 1 }); D.shade('_' + n, cx, .06, w, h * .95); out[n] = [n === 'h_l' || n === 'h_r' ? this.legs('_' + n, w, h, cx, a, 36 / pw) : K.build(), D.build()] } this.h = 670 * .003364; return out
  }
  legs(n, w, h, cx, c, half) { // tiga lajur terpisah: kaki kiri, sepeda, kaki kanan
    const [x, y, W, H] = SPR[n], [AW, AH] = ATL[2], P = [], U = [], A = [], L = [], N = 24; for (const [a, b, l] of [[0, c - half, -1], [c - half, c + half, 0], [c + half, 1, 1]]) for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, q = [[a, t0], [b, t0], [b, t1], [a, t1]]; for (const k of [0, 1, 2, 0, 2, 3]) { const [u, t] = q[k]; P.push(cx + (u - .5) * w, t * h, l ? .004 : 0); U.push((x + u * W) / AW, (y + (1 - t) * H) / AH); A.push(0, -(t || .001)); L.push(l) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(A, 2)); g.setAttribute('aL', new THREE.Float32BufferAttribute(L, 1)); return g
  }
  update(dt, v, o) {
    if (!this.geo) return;
    this.ph += dt * Math.min(13, 3 + v * .3) * (o.kick || o.duck || o.air ? .0 : 1); const c = Math.cos(this.ph), T = G.uT.value; const n = o.over ? 'h_lean' : o.wave ? 'h_wave' : o.duck ? 'h_slide' : o.air ? 'h_kick' : o.kick ? 'h_kick' : c >= 0 ? 'h_l' : 'h_r';
    if (n !== this.now) { const p = this.now; this.now = n; const g = this.geo[n]; this.body.geometry = g[0]; this.shadow.geometry = g[1]; const ped = n === 'h_l' || n === 'h_r'; this.body.material = ped ? this.legM : this.stM; if (!(ped && (p === 'h_l' || p === 'h_r'))) this.pop = 0 }
    const amp = .09 * this.h; if (n === 'h_l') this.leg.value.set((1 - c) * amp, -(1 - c) * amp); else if (n === 'h_r') this.leg.value.set(-(1 + c) * amp, (1 + c) * amp);
    this.pop = Math.min(1, this.pop + dt * 7); const e = 1 - Math.pow(1 - this.pop, 3), sq = n === 'h_slide' ? .95 : 1.05, k = lerp(sq, 1, e); this.body.scale.set(2 - k, k, 1);
    const ped = n === 'h_l' || n === 'h_r', kick = n === 'h_kick'; this.body.position.y = ped ? Math.abs(Math.sin(this.ph)) * .025 : n === 'h_slide' ? Math.abs(Math.sin(T * 31)) * .02 : kick ? Math.abs(Math.sin(T * 11)) * .012 : 0;
    this.body.rotation.z = ped ? c * .022 : n === 'h_slide' ? Math.sin(T * 17) * .015 : kick ? Math.sin(T * 1.7) * .03 : n === 'h_jump' ? Math.sin(T * 4) * .05 : 0
  }
}
/* w,d,h = ukuran tabrakan; W = lebar lukisan; rel = ikut melaju ke arah pemain */
const one = (n, W, H) => new Spr((K, D) => { K.add(n, 0, 0, 0, W, H, { act: 1 }); D.shade(n, 0, .04, W, H) });
const tile = (n, W, H, k, gap = W) => new Spr((K, D) => { for (let i = 0; i < k; i++) { const x = (i - (k - 1) / 2) * gap; K.add(n, x, 0, 0, W, H, { act: 1, sway: 0 }); D.shade(n, x, .04, W, H) } });
const still = () => { }, bob = (f, a, r = .03) => (m, t) => { m.body.position.y = Math.abs(Math.sin(t * f)) * a; m.body.rotation.z = Math.sin(t * f) * r };
const swing = (m, t) => { m.body.rotation.x = Math.sin(t * 2.1) * .05 };
const KAKI_T = .58; // kaki kaiju mendarat segini detik sebelum pemain sampai
const ACT = {
  nenek: { w: .5, d: .4, h: 1.7, make: () => tiga('nenek', 1, .3), anim: bob(5, .03, .02) },
  kucing: { w: .5, d: .35, h: .95, make: () => tiga('kucing', .92, .35), anim: (m, t) => { m.body.scale.y = 1 + Math.sin(t * 2.4) * .02 } },
  pagar: { w: 1, d: .3, h: .95, make: () => one('pagar', 2, 1.32), anim: still },
  truk: { w: 1.25, d: 1.4, h: 3, rel: .65, make: () => mkTruk(), anim: bob(13, .025, .004) },
  motor: { w: .6, d: .8, h: 2, rel: .8, make: () => mkMotor(), anim: (m, t) => { m.body.rotation.z = Math.sin(t * 2.4) * .06; m.body.rotation.y = Math.sin(t * 2.4) * .1; m.body.position.y = Math.abs(Math.sin(t * 12)) * .02 } },
  sepeda3: { w: 1.05, d: .5, h: 1.6, make: () => one('sepeda3', 2.15), anim: still },
  krat: { w: .75, d: .5, h: 1.8, make: () => tiga('krat', 1.55, .5), anim: still },
  papan: { w: .65, d: .4, h: 1.7, make: () => one('papan', 1.4), anim: still },
  kakashi: { w: .8, d: .4, h: 2.3, make: () => tiga('kakashi', 2, .3), anim: (m, t) => { m.body.rotation.z = Math.sin(t * 2.6) * .13 } },
  daruma: { w: .95, d: .8, h: 2.1, rel: .42, make: () => tiga('daruma', 2, 1), anim: (m, t) => { m.body.rotation.z = Math.sin(t * 4) * .24; m.body.position.x = Math.sin(t * 4) * -.22 } },
  jerami: { w: 1, d: .7, h: 1.6, rel: .4, make: () => tiga('jerami', 2.2, .9), anim: bob(6, .1, .05) },
  gerobak: { w: .7, d: .5, h: 1.6, make: () => tiga('gerobak', 1.55, .45), anim: still },
  tanuki: { w: .65, d: .4, h: 1.6, make: () => tiga('tanuki', 1.45, .5), anim: (m, t) => { m.body.rotation.z = Math.sin(t * 3) * .08 } },
  babi: { w: .7, d: .5, h: 1.45, rel: .55, make: () => tiga('babi', 1.45, .6), anim: bob(11, .13, .05) },
  gagak: { w: .55, d: .4, h: 1.5, make: () => tiga('gagak', 1.2, .4), anim: still },
  /* satu kaki kaiju, nutup 2 jalur. o.jt = detik sebelum pemain sampai */
  kaiju: { w: 2.1, d: 1.1, h: 60, make: mkKaki, anim: (m, t, o) => { const T0 = KAKI_T, F = .42, k = clamp((o.jt - T0) / F), a = T0 - o.jt, sq = a > 0 && a < .3 ? Math.sin(a / .3 * Math.PI) : 0; m.body.position.y = 46 * k * (2 - k) ; m.body.scale.set(1 + .05 * sq, 1 - .06 * sq, 1); m.body.visible = o.jt < T0 + F; const U = m.jejak.material.uniforms; U.uA.value = smooth(3, 1.9, o.jt); U.uR.value = o.jt < T0 ? smooth(0, .18, a) : 0; U.uG.value = t } },
  ufo: { w: 1.2, d: 1, h: 9, make: () => { const r = new Spr((K, D) => { K.add('ufo', 0, 4.6, 0, 3.7, 0, { act: 1 }); D.flat('bushA', 0, 0, 2.6, 2.2) }); r.beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, 1.35, 5, 24, 1, true).translate(0, 2.5, 0), beamMat); r.beam.frustumCulled = false; r.root.add(r.beam); return r }, anim: (m, t, o) => { const q = smooth(.75, .1, o.jt); m.body.position.y = Math.sin(t * 5) * .16 - q * .5; m.body.rotation.z = Math.sin(t * 6.5) * .09; m.beam.scale.x = m.beam.scale.z = .8 + .25 * q + Math.sin(t * 17) * .05; m.beam.visible = true } },
  turbo: { w: .8, d: .7, h: 2.2, rel: .6, make: () => { const r = tiga('turbo', 2.75, .6, { glow: 1 }), q = tiga('turbo2', 2.75, .6, { noShadow: 1, glow: 1 }); r.a = r.body; r.b = q.body; r.body = new THREE.Group(); r.root.remove(r.a); r.body.add(r.a, r.b); r.root.add(r.body); return r }, anim: (m, t, o) => { const f = t * 4.6 % 1, l = f < .5; m.a.visible = l; m.b.visible = !l; const q = Math.abs(Math.sin(f * Math.PI * 2)); m.body.position.y = q * .3; m.body.scale.set(1 + (1 - q) * .05, 1 - (1 - q) * .07, 1); m.body.rotation.z = l ? .06 : -.06; m.body.rotation.y = l ? .16 : -.16 } },
  palang: { w: 5.4, d: .3, h: .95, need: 'jump', make: () => tile('palang', 2.2, 1.12, 5, 2.16), anim: still },
  jeruk: { w: 5.4, d: .4, h: .95, need: 'jump', make: () => tile('jeruk', 1.62, 0, 7, 1.55), anim: still },
  portal: { w: 5.4, d: .3, lo: 1.25, h: 4, need: 'duck', make: () => tile('portal', 3.7, 2.5, 3, 3.6), anim: still },
  noren: { w: 5.4, d: .3, lo: 1.25, h: 4, need: 'duck', make: () => tile('noren', 11, 3.4, 1), anim: swing },
  bendera: { w: 5.4, d: .3, lo: 1.25, h: 4, need: 'duck', make: () => tile('bendera', 11.4, 3.4, 1), anim: swing },
  /* yokai, cuma di bagian gelap hutan kuil */
  kasa: { w: .6, d: .5, h: 2, make: () => tiga('kasa', 1.6, .8), anim: (m, t) => { const q = Math.abs(Math.sin(t * 4.2)), k = 1 - .16 * Math.pow(1 - q, 5); m.body.position.y = q * .7; m.body.scale.set(2 - k, k, 1); m.body.rotation.y = Math.sin(t * 2.1) * .5; m.body.rotation.z = Math.sin(t * 4.2) * .1 } },
  chochin: { w: .6, d: .5, h: 2.6, make: () => tiga('chochin', 1.35, .7, { glow: 1 }), anim: (m, t) => { m.body.position.y = .35 + Math.sin(t * 2.6) * .16; m.body.rotation.z = Math.sin(t * 1.9) * .16; m.body.rotation.y = Math.sin(t * 1.3) * .55 } },
  yurei: { w: .5, d: .5, h: 2.6, rel: .22, make: () => tiga('yurei', 1.3, .4), anim: (m, t) => { m.body.position.y = .22 + Math.sin(t * 1.7) * .1; m.body.rotation.z = Math.sin(t * 1.1) * .1; m.body.rotation.y = Math.sin(t * .9) * .4 } },
  oni: { w: .95, d: .7, h: 3.2, rel: .3, make: () => tiga('oni', 2.9, 1), anim: (m, t) => { const q = Math.sin(t * 5); m.body.position.y = Math.abs(q) * .16; m.body.rotation.z = q * .07; m.body.rotation.y = q * .28 } },
  noppera: { w: .5, d: .4, h: 2.4, make: () => tiga('noppera', .86, .5), anim: (m, t) => { m.body.rotation.y = Math.sin(t * .8) * .5; m.body.rotation.z = Math.sin(t * 13) * .012 } },
  gaki: { w: .7, d: .5, h: 1.6, rel: .55, make: () => tiga('gaki', 1.75, .8), anim: (m, t) => { const q = Math.sin(t * 9); m.body.position.y = Math.abs(q) * .22; m.body.rotation.z = q * .1; m.body.rotation.y = Math.sin(t * 4.5) * .35 } },
  tangan: { w: 5.4, d: .35, h: .95, need: 'jump', make: () => new Tiga('tangan', p => { p.off = .03; for (let i = 0; i < 9; i++) p.relief('tangan', .95 + (i % 3) * .1, .28, { x: (i - 4) * 1.22, z: i % 2 * .3 }) }, d => { for (let i = 0; i < 9; i++) d.shade('tangan', (i - 4) * 1.22, .04, 1) }), anim: (m, t) => { m.body.scale.y = .92 + Math.sin(t * 7) * .1; m.body.rotation.z = Math.sin(t * 3) * .008 } },
  leher: { w: 5.4, d: .4, lo: 1.25, h: 6, need: 'duck', make: () => tiga('leher', 14.5, 1, { x: -1, y: 1.22, off: .09 }), anim: (m, t) => { m.body.position.y = Math.sin(t * 2) * .05; m.body.rotation.y = Math.sin(t * 1.4) * .04 } },
  dokuro: { w: 5.4, d: .7, lo: 1.25, h: 12, need: 'duck', make: () => tiga('dokuro', 15.5, 3.6, { x: -.6, off: .16 }), anim: (m, t, o) => { const k = smooth(130, 62, o.gap); m.body.position.y = -9.5 * (1 - k) + Math.sin(t * 1.6) * .1; m.body.rotation.y = Math.sin(t * .9) * .1; m.body.rotation.x = .1 * (1 - k) } },
  tulang: { w: 1, d: .7, h: 9, make: () => ({ root: new THREE.Group(), body: new THREE.Group() }), anim: still }, // tangan tengkorak di jalur kiri dan kanan
  /* muncul mendadak dari pinggir jalan, pas sudah dekat */
  kaget: { w: .6, d: .5, h: .95, make: () => { const r = new Spr((K, D) => K.add('seru', 0, 0, 0, 1.6, 0, { act: 1 })); r.seru = r.body; r.vs = [['shiba', 1.15], ['kucing', 1.1], ['shiba', 1.15], ['babi', 1.55], ['kucing', 1.1], ['yurei', 1.35], ['gaki', 1.6]].map(([n, w]) => { const L = { kucing: ['ku1', 'ku2'], shiba: ['sh1', 'sh2'] }[n]; if (L) { const f = L.map(k => new Spr((K, D) => { const W = 1.95 * SPR[k][2] / SPR[L[0]][2]; K.add(k, 0, 0, 0, W, 0, { act: 1, sway: 0 }); if (k === L[0]) D.shade(k, 0, .04, W) })), q = { root: new THREE.Group(), body: new THREE.Group(), lari: f.map(x => x.body), top: 1.95 / asp(L[0]) }; q.body.add(...q.lari); q.root.add(q.body, f[0].shadow); r.root.add(q.root); return q } const q = tiga(n, w, w * .38); r.root.add(q.root); q.top = w / asp(n); return q }); return r }, anim: still },
  onigiri: { item: 1, make: () => tiga('onigiri', 1.15, .3) }, ramune: { item: 1, make: () => one('ramune', .5) }, omamori: { item: 1, make: () => tiga('omamori', .95, .2) }
};
for (const k of ['onigiri', 'ramune', 'omamori']) ACT[k].anim = (m, t) => { m.body.position.y = .75 + Math.sin(t * 3) * .12; m.body.rotation.z = Math.sin(t * 2.2) * .12 };
const beamMat = new THREE.ShaderMaterial({ uniforms: G, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uCurve,uDrop;varying float y;void main(){y=uv.y;vec4 w=modelMatrix*vec4(position,1.);float d=max(0.,-w.z);w.y-=d*d*uDrop;w.x+=d*d*uCurve;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying float y;void main(){gl_FragColor=vec4(vec3(1.,.93,.55)*(.12+.3*y),1.);}' });
