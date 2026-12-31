/* Rute: potongan jalan 40 m, tiap potong satu mesh. 5 babak dari sekolah sampai rumah. */
const CH = 40;
const ZONES = [
  { s: 0, jp: '海岸通り', id: 'Jalan pinggir laut', petal: '#ffffff' },
  { s: 1200, jp: '商店街', id: 'Gang pertokoan', petal: '#ffd9e6' },
  { s: 2400, jp: '田んぼ道', id: 'Jalan sawah', petal: '#ffe07a' },
  { s: 3600, jp: '神社の森', id: 'Hutan kuil', petal: '#ffb48a' },
  { s: 4800, jp: '夜の住宅街', id: 'Komplek malam', petal: '#c4d0ff' }
], END = 6000;
const ROAD = '#8b898c';
const SIGNS = [['ラーメン', '#d8342b', '#fff'], ['本屋', '#1f4e8c', '#fff'], ['花屋', '#f7a8c4', '#5a1f3a'], ['駄菓子', '#ffce3a', '#8a2a1a'], ['パン', '#f4e3c0', '#7a4420'], ['酒屋', '#234', '#ffd98a'], ['お好み焼き', '#e8622c', '#fff'], ['薬局', '#2fa35a', '#fff'], ['カラオケ', '#7a3fb0', '#ffe84a'], ['たい焼き', '#fff3d8', '#c4402a'], ['銭湯', '#2a6fc0', '#fff'], ['喫茶店', '#5a3a28', '#ffe9c4'], ['バス', '#1f9ad0', '#fff'], ['学校', '#f8f4e6', '#234'], ['寿司', '#fff', '#c22'], ['時計', '#2b7f86', '#fff']];
let atlasTex, roadTex, signMat, roadMat;
function makeAtlas() {
  const F = '"Dela Gothic One","IPAGothic","Hiragino Sans",sans-serif';
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  SIGNS.forEach((s, i) => { const X = i % 4 * 256, Y = (i >> 2) * 128; x.fillStyle = s[1]; x.fillRect(X, Y, 256, 128); x.strokeStyle = s[2]; x.lineWidth = 5; x.strokeRect(X + 9, Y + 9, 238, 110); x.fillStyle = s[2]; let z = 82; x.font = z + 'px ' + F; const w = x.measureText(s[0]).width; if (w > 216) { z = z * 216 / w } x.font = z + 'px ' + F; x.fillText(s[0], X + 128, Y + 68) });
  const r = document.createElement('canvas'); r.width = 768; r.height = 1024; const y = r.getContext('2d'); y.textAlign = 'center'; y.textBaseline = 'middle'; y.fillStyle = '#fff';
  ['止まれ', '通学路', '帰り道'].forEach((t, i) => [...t].forEach((ch, j) => { y.save(); y.translate(128 + i * 256, 171 + j * 341); y.scale(1, 1.42); y.font = '225px ' + F; y.fillText(ch, 0, 8); y.restore() }));
  y.globalCompositeOperation = 'destination-out'; const R = RNG(3); for (let i = 0; i < 900; i++) { y.globalAlpha = .7; y.fillRect(R() * 768, R() * 1024, 1 + R() * 6, 1 + R() * 3) }
  const mk = c => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t }; atlasTex = mk(c); roadTex = mk(r);
  const tm = (map, road) => new THREE.ShaderMaterial({ uniforms: Object.assign({ uMap: { value: map } }, G), side: THREE.DoubleSide, transparent: road, depthWrite: !road, polygonOffset: road, polygonOffsetFactor: -1, polygonOffsetUnits: -2, vertexShader: `uniform float uCurve,uDrop;varying vec2 u;varying float vD;void main(){u=uv;vec4 w=modelMatrix*vec4(position,1.);float d=max(0.,-w.z);w.y-=d*d*uDrop;w.x+=d*d*uCurve;vD=d;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `precision highp float;varying vec2 u;varying float vD;uniform sampler2D uMap;uniform vec3 uLit,uShade,uFog;uniform float uNight;void main(){vec4 c=texture2D(uMap,u);float f=smoothstep(70.,250.,vD)*.8;${road ? 'c.rgb=uLit*.97;if(c.a<.3)discard;' : 'c.rgb*=mix(uLit*.97,vec3(1.05),uNight);'}gl_FragColor=vec4(mix(c.rgb,uFog,f),c.a);}` });
  signMat = tm(atlasTex, false); roadMat = tm(roadTex, true)
}
class Signs { constructor() { this.P = []; this.U = [] }
  /* papan menghadap: f=arah normal ('x','-x','z') */
  add(i, x, y, z, w, h, f) { const u = i % 4 / 4, v = 1 - ((i >> 2) + 1) * .125; const R = f === 'z' ? [1, 0] : f === 'x' ? [0, -1] : [0, 1]; const q = (a, b) => [x + R[0] * a * w / 2, y + b * h / 2, z + R[1] * a * w / 2]; const A = q(-1, -1), B = q(1, -1), C = q(1, 1), D = q(-1, 1); this.P.push(...A, ...B, ...C, ...A, ...C, ...D); const a = [u + .002, v + .002], b = [u + .248, v + .002], c = [u + .248, v + .123], d = [u + .002, v + .123]; this.U.push(...a, ...b, ...c, ...a, ...c, ...d) }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); return g } }

const pick = (R, a) => a[Math.floor(R() * a.length)];
function road(B, dash = true) { B.strip(-5.3, 0, 5.3, 0, ROAD, 5); B.strip(-4.98, .012, -4.78, .012, '#eef1f6', 5); B.strip(4.78, .012, 4.98, .012, '#eef1f6', 5); if (dash) for (let i = 0; i < 4; i++) B.strip(-.07, .012, .07, .012, '#f4f6fa', 5, -i * 10 - 2, -i * 10 - 6) }
function poles(B, x, side = 1, h = 8.5) {
  for (const z of [-10, -30]) {
    B.add(SH.cyl(.1, .16, h, 8, 4), { c: '#8f8f98', c2: '#b9bac4', p: [x, h / 2, z], cast: 1 }); B.box(x, h - 1, z, 1.9, .12, .12, '#6b6d78', { cast: 1 }); B.box(x, h - 1.7, z, 1.4, .12, .12, '#6b6d78', { cast: 1 });
    B.add(SH.cyl(.24, .24, .7, 10), { c: '#9fa6b4', c2: '#c9d0dc', p: [x + .42 * side, h - 2.6, z], cast: 1 }); for (const d of [-.85, 0, .85]) B.box(x + d, h - .88, z, .09, .18, .09, '#f2f4f8');
    if (z === -10) { B.box(x - .02, 1.6, z + .17, .3, .9, .03, '#ffd23c'); }
    for (const d of [-.85, 0, .85, -.6, .6]) { const y = Math.abs(d) === .6 ? h - 1.6 : h - .72; for (let i = 0; i < 6; i++) { const f = t => y - .75 * 4 * t * (1 - t), a = i / 6, b = (i + 1) / 6, dy = f(b) - f(a), L = 20 / 6; B.add(SH.box(.035, .035, Math.hypot(L, dy)), { c: '#3a4058', p: [x + d, (f(a) + f(b)) / 2, z - (a + b) / 2 * 20], r: [Math.atan2(dy, L), 0, 0], cast: d === 0 }) } }
  }
}
/* pagar jalan baja bergelombang, warnanya pita terang-gelap seperti di referensi */
function rail(B, x, side = 1, y0 = 0) { for (let i = 0; i < 10; i++) { const z = -2 - i * 4; B.box(x - side * .1, y0, z, .16, .98, .18, '#b9c4d6', { cast: 1 }); B.add(SH.sph(.11, 8, 6), { c: '#e8eef6', p: [x - side * .1, y0 + 1, z] }) } const P = [[0, .44], [.1, .5], [.1, .58], [.02, .65], [.1, .72], [.1, .8], [0, .87]], C1 = ['#5d6f9c', '#9fafca', '#66789f', '#e9f0f8', '#b3c1d8', '#f6fafe']; for (let i = 0; i < 6; i++) { const a = P[i], b = P[i + 1]; side > 0 ? B.strip(x + b[0], y0 + b[1], x + a[0] + .0001, y0 + a[1], C1[i], 2) : B.strip(x - a[0], y0 + a[1], x - b[0] + .0001, y0 + b[1], C1[i], 2) } B.H.push(x, y0 + .87, 0, x, y0 + .87, -40, x, y0 + .44, -40, x, y0 + .87, 0, x, y0 + .44, -40, x, y0 + .44, 0) }
/* pembantu: sebar papan bergambar */
const tree = (B, x, y, z, s, R, n) => { n ||= R() < .5 ? 'treeA' : 'treeB'; B.K2.add(n, x, y - .15 * s, z, 5.6 * s, 0, { flip: R() < .5, yaw: (R() - .5) * .5, sway: .06 }) };
const tuft = (B, n, x, y, z, w, R, sw = .07) => B.K2.add(n, x, y, z, w, 0, { flip: R() < .5, yaw: (R() - .5) * .7, sway: sw });
const dap = (B, R, x0, x1, n = 3) => { for (let i = 0; i < n; i++) B.D.flat('bushA', lerp(x0, x1, R()), -5 - i * 40 / n - R() * 5, 5 + R() * 2, 4.5 + R() * 3, R() * 6) };
/* gerombol pohon dan semak untuk menutup ujung potongan. f(x) = tinggi tanah di x */
const rimbun = (B, R, z, x0, x1, f, o = {}) => { const s = Math.sign(x1 - x0), n = Math.ceil(Math.abs(x1 - x0) / (o.gap || 2.2)); for (let i = 0; i < n; i++) { const x = lerp(x0, x1, (i + .3 + R() * .4) / n), far = Math.min(1, Math.abs(x - x0) / 8), w = lerp(o.w0 || 2.2, o.w1 || 6, far) * (.9 + R() * .3); B.K2.add(pick(R, far < .3 ? ['bushA', 'bushA', 'grass'] : o.t || ['treeB', 'treeA', 'bushA']), x, f(x) - .18 * w * .3, z - R() * 1.6 - far * 1.2, w, 0, { flip: R() < .5, yaw: (R() - .5) * .5, sway: .05 }) } for (let i = 0; i < n + 2; i++) { const x = lerp(x0, x1 * .7 + x0 * .3, R()); B.K2.add(R() < .3 ? 'flower' : 'grass', x, f(x) - .1, z + .2 + R() * .8, 1.7 + R() * .7, 0, { flip: R() < .5, sway: .08 }) } return s };
/* tutup ujung: bidang tegak dari kaki tebing sampai garis tanah */
const tutup = (B, z, P, y0, c, n = 1) => { for (let i = 0; i < P.length - 1; i++) { const [a, ya] = P[i], [b, yb] = P[i + 1], N = [0, .5, n]; B.tri([a, y0, z], [b, y0, z], [b, yb, z], N, c, c, 4); B.tri([a, y0, z], [b, yb, z], [a, ya, z], N, c, c, 4) } };
const lereng = x => x > -9 ? lerp(0, -.6, (-6.4 - x) / 2.6) : lerp(-.6, -13, (-9 - x) / 17);
function coast(v) {
  const B = new Geo(), S = new Signs(), R = RNG(11 + v * 7), K = B.K2; road(B, false); B.strip(-.09, .012, .09, .012, '#eef1f6', 5);
  B.strip(-6.7, .02, -5.3, .02, '#8a8378', 5); rail(B, -5.75, 1); B.strip(-9, -.6, -6.4, 0, '#5b7a34'); B.strip(-26, -13, -9, -.6, '#2f5a2e');
  for (let i = 0; i < 15; i++) tuft(B, R() < .3 ? 'plume' : R() < .3 ? 'flower' : 'grass', -7.2 - R() * 1.7, -.55, -i * 2.7 - R(), 2.1 + R() * .9, R, .09);
  for (let i = 0; i < 16; i++) { const x = -9.4 - R() * 6; tuft(B, i % 3 ? 'bushA' : 'treeB', x, lereng(x) - .5, -i * 2.5 - R() * 2, 3 + R() * 1.6, R, .05) }
  for (let i = 0; i < 4; i++) K.add('hill2', -21 - R() * 6, -14, -i * 10 - R() * 4, 26, 6.5, {}); for (let i = 0; i < 26; i++) { const x = -8.6 - R() * 9; tuft(B, R() < .4 ? 'plume' : 'grass', x, lereng(x) - .25, -i * 1.55 - R(), 2 + R() * .8, R, .08) }
  poles(B, -6.95); dap(B, R, -5, -3.4); B.box(5.45, 0, -20, .3, .14, 40, '#b7b3b0');
  if (v === 2) { // sekolah
    B.strip(5.6, .12, 9, .12, '#b0aaa2', 5); B.strip(9, .12, 44, .12, '#cbb992', 5); for (let i = 0; i < 5; i++) K.side('gerbang', 8.4, .05, -i * 8.2 + 1, 8.1, 2.3, { flip: i % 2 });
    K.side('sekolah', 17.5, .1, 4, 46, 11.5); B.box(20.6, 0, -19, 6, 9, 44, '#e4dcc8'); for (const z of [-4, -15, -27, -38]) tree(B, 12.4, .1, z, 1, R);
    rimbun(B, R, -39.2, 6.2, 26, () => .1, { w0: 2.2, w1: 7, gap: 1.7 });
  } else {
    B.strip(5.6, .1, v ? 7 : 8.8, .1, '#5b7a34'); for (let i = 0; i < 13; i++) tuft(B, R() < .3 ? 'flower' : 'grass', 6.1 + R() * .6, -.05, -i * 3 - R(), 1.5 + R() * .5, R);
    if (v === 0) { K.side('tembok', 7.2, 0, .85, 21.85, 4.6, { tilt: 1.5 }); K.side('tembok', 7.25, 0, -18, 23, 4.6, { tilt: 1.5, flip: 1 }); for (const z of [-19, -20.4, -39.4, -.6]) tuft(B, 'bushA', 8.7, 3.2, z, 3, R); tuft(B, 'bushA', 7.4, -.1, -19.8, 2.6, R); B.strip(8.6, 3.4, 16, 5, '#3f6e34'); B.strip(16, 5, 36, 20, '#2f5a2e'); for (const z of [0, -40]) for (const P of [[[6.9, -.8], [7.3, .1], [8.66, 4.2], [9.6, 3.9], [16, 5], [36, 20]], [[36, 20], [16, 5], [9.6, 3.9], [8.66, 4.2], [7.3, .1], [6.9, -.8]]]) tutup(B, z, P, -3, '#3b6231', z ? -1 : 1); B.strip(6.6, .08, 36, .08, '#3b6231'); for (let i = 0; i < 18; i++) { const x = 9.6 + R() * 6; tuft(B, R() < .4 ? 'plume' : 'grass', x, 3.5 + (x - 8.6) * .2 - .2, -i * 2.2 - R(), 2.2 + R(), R, .08) } for (let i = 0; i < 9; i++) tuft(B, i % 2 ? 'bushA' : 'treeA', 11.4 + R() * 4, 3.4, -i * 4.5 - R() * 2, 5 + R() * 2.4, R, .05) }
    else { B.strip(6.7, .1, 16, 3.2, '#4b6b30'); B.strip(16, 3.2, 36, 20, '#2f5a2e'); for (let i = 0; i < 34; i++) { const x = 7.4 + R() * 6.5; tuft(B, R() < .35 ? 'plume' : R() < .4 ? 'flower' : 'grass', x, .1 + (x - 6.7) * .33 - .25, -i * 1.17 - R() * 2, 2.3 + R() * .8, R, .09) } for (let i = 0; i < 9; i++) { const x = 11 + R() * 4.5; tuft(B, ['bushA', 'treeB', 'treeA'][i % 3], x, .1 + (x - 6.7) * .34 - .4, -i * 4.5 - R() * 2, 5 + R() * 2, R, .05) } }
    const naik = x => v ? .1 + (x - 6.7) * .34 : x < 8 ? .1 : 3.4 + (x - 8.6) * .22; if (v) { rimbun(B, R, -.4, 6.5, 20, naik, { w0: 2.8, w1: 7.5, gap: 1.5 }); rimbun(B, R, -36.6, 6.5, 20, naik, { w0: 2.8, w1: 8, gap: 1.5 }) } else { tuft(B, 'bushA', 7.2, -.1, -.2, 2.9, R); for (const [n, x, y, w] of [['bushA', 8.6, .2, 3.6], ['grass', 7.9, 0, 2.6], ['bushA', 9.4, 1.9, 3.4], ['bushA', 10.6, .9, 4.4], ['treeB', 13.4, 1.6, 5.4]]) tuft(B, n, x, y, .35, w, R); tuft(B, 'bushA', 7.3, -.1, -38.6, 2.9, R) }
    for (let i = 0; i < 4; i++) K.add('hill', 30 + R() * 4, 6, -i * 10 - R() * 4, 30, 9.5, {}); for (let i = 0; i < 16; i++) { const x = 16.5 + (i % 4) * 3.4 + R() * 2; tuft(B, i % 3 ? 'treeA' : 'treeB', x, lerp(v ? 3.2 : 5, 20, (x - 16) / 20) - 1.2, -i * 2.5 - R() * 2, 7.5 + R() * 2.5, R, .04) }
    if (v === 1) { B.add(SH.cyl(.07, .07, 3.2, 8), { c: '#e07a2c', p: [5.9, 1.6, -16], cast: 1 }); B.add(SH.cyl(.62, .62, .12, 20), { c: '#e8842c', p: [5.8, 3, -15.9], r: [Math.PI / 2 - .1, 0, .35] }); B.add(SH.cyl(.52, .52, .04, 20), { c: '#5f9adb', c2: '#dff0ff', k: 2, p: [5.78, 3.01, -15.82], r: [Math.PI / 2 - .1, 0, .35] }) }
    else { B.add(SH.cyl(.05, .05, 2.4, 8), { c: '#cfd6e0', p: [5.95, 1.2, -20] }); B.add(SH.cyl(.42, .42, .05, 20), { c: '#3a7fd0', p: [5.95, 2.5, -20], r: [Math.PI / 2, 0, 0] }); S.add(12, 5.95, 2.5, -19.95, .7, .36, 'z') }
  } return [B, S]
}
/* rumah berderet serong, seperti panggung lukis: gambarnya selalu kebaca dari belakang sepeda */
const row = (B, s, names, x, z0, step, w, o = {}) => names.forEach((n, i) => B.K2.add(n, s * x, o.y || 0, z0 - i * step, w, 0, { yaw: -s * (o.yaw ?? .8), glow: o.glow }));
function town(v) {
  const B = new Geo(), S = new Signs(), R = RNG(101 + v * 13), K = B.K2; road(B, false); const T = [1, 2, 3, 4, 5, 6].map(i => 'toko' + i);
  for (const s of [-1, 1]) { B.box(s * 5.42, 0, -20, .25, .15, 40, '#e6e8ea'); B.strip(s < 0 ? -44 : 5.5, .13, s < 0 ? -5.5 : 44, .13, '#cdbfae', 5); const o = s < 0 ? v * 3 : v * 3 + 2; row(B, s, [0, 1, 2, 3, 4, 5, 6].map(i => T[(i * (s < 0 ? 1 : 5) + o) % 6]), 9.7, -.5, 40 / 7, 7.2); for (let i = 0; i < 4; i++) K.add('treeA', s * (17 + R() * 5), 0, -i * 10 - R() * 5, 10, 0, { flip: R() < .5 });
    for (let i = 0; i < 6; i++) { const n = pick(R, ['papan', 'sepeda3', 'krat', 'flower', 'krat', 'flower']), w = { papan: 1.1, sepeda3: 1.9, krat: 1.1, flower: 1.9 }[n]; K.add(n, s * (6.3 + R() * .3), .13, -i * 6.7 - R() * 3 - 1, w, 0, { flip: s > 0, yaw: -s * .3 }) } }
  poles(B, -6, 1, 9.5);
  for (const z of [-20]) for (let i = 0; i < 15; i++) { const t = i / 14, x = lerp(-7.2, 7.2, t), y = 8.4 - 1.3 * 4 * t * (1 - t); if (i < 14) B.add(SH.box(1.03 * Math.hypot(1, 1.3 * 4 * (2 * t - 1) / 14.4) + .04, .035, .035), { c: '#3a3040', p: [x + .514, y + .34 + (8.4 - 1.3 * 4 * ((i + 1) / 14) * (1 - (i + 1) / 14) - y) / 2, z], r: [0, 0, Math.atan(1.3 * 4 * (2 * (t + 1 / 28) - 1) / 14.4)] }); if (i % 2) { B.add(SH.sph(.3, 10, 8), { c: v ? '#f3e6c4' : '#d8432c', c2: v ? '#fff6dc' : '#ef6a4a', k: 2, p: [x, y, z], s: [1, 1.15, 1] }); B.box(x, y + .28, z, .22, .08, .22, '#2b2430'); B.box(x, y - .4, z, .22, .08, .22, '#2b2430') } } dap(B, R, -4, 4, 1); return [B, S]
}
function rice(v) {
  const B = new Geo(), S = new Signs(), R = RNG(201 + v * 17), K = B.K2; road(B); for (const s of [-1, 1]) { const st = (a, ya, b, yb, c, k) => s > 0 ? B.strip(a, ya, b, yb, c, k) : B.strip(-b, yb, -a, ya, c, k); st(5.3, 0, 7, -.1, '#8f9a44'); st(7, -.1, 7.5, -.5, '#7a6a4a'); st(7.5, -.5, 70, -.5, '#94782f');
    for (let i = 0; i < 11; i++) tuft(B, R() < .25 ? 'flower' : 'grass', s * (5.9 + R() * .9), -.08, -i * 3.6 - R(), 1.4 + R() * .5, R);
    for (let r = 0; r < 6; r++) for (let q = 0, n = r < 2 ? 21 : 10; q < n; q++) K.add('padi', s * (10.2 + r * 4.6 + R() * .5), -.6, -q * 40 / n - R() - r * .7, 5.6, 1.75 + R() * .3, { flip: R() < .5, sway: .08 }) }
  poles(B, -6.6);
  if (v === 0) { for (let i = 0; i < 9; i++) tuft(B, 'matahari', 7.2 + R() * .5, -.3, -1.5 - i * 4.4, 2.4 + R() * .4, R, .05); K.add('gubuk', -19, -.6, -30, 13, 0, {}); K.add('rak', -10.5, -.5, -14, 3.6, 0, { yaw: .3 }) }
  else { K.add('rak', 11, -.5, -9, 3.6, 0, { yaw: -.3 }); K.add('rak', 11.6, -.5, -22, 3.6, 0, { yaw: -.3 }); K.add('kakashi', -10.6, -.5, -18, 2.5, 0) }
  for (const [x, z] of [[(v ? -1 : 1) * 27, -12], ...(v ? [[24, -33]] : [])]) { K.add('treeB', x, -.4, z, 12, 0); for (let i = 0; i < 5; i++) tuft(B, i % 2 ? 'bushA' : 'grass', x - 4 + i * 2, -.4, z + .8 + R(), 4 + R() * 1.5, R) } return [B, S]
}
function shrine(v) {
  const B = new Geo(), S = new Signs(), R = RNG(301 + v * 19), K = B.K2; road(B, false); for (const s of [-1, 1]) { s < 0 ? B.strip(-44, .1, -5.3, .02, '#50602e') : B.strip(5.3, .02, 44, .1, '#50602e'); for (let i = 0; i < 20; i++) B.add(SH.box(.5, .4 + R() * .2, 1.8), { c: '#7a7a80', c2: '#a8a8ac', p: [s * 5.7, .15, -1 - i * 2], r: [0, (R() - .5) * .15, 0] });
    for (let i = 0; i < 9; i++) tuft(B, R() < .55 ? 'pakis' : R() < .5 ? 'grass' : 'flower', s * (7.1 + R() * 1.5), -.05, -i * 4.5 - R() * 2, 2.6 + R(), R, .04);
    for (let i = 0; i < 8; i++) { const x = s * (9.4 + (i % 3) * 4 + R() * 2), h = 15 + R() * 6; K.add(R() < .5 ? 'cedar1' : 'cedar2', x, -.2, -i * 5 - R() * 3, h * .4, h, { flip: R() < .5, sway: .08 }) }
    for (let i = 0; i < 4; i++) tuft(B, i % 2 ? 'bushA' : 'treeA', s * (13 + R() * 7), -.2, -i * 10 - R() * 5, 6.5 + R() * 3, R, .05) }
  K.add('torii', 0, -.1, v ? -20 : -12, 19, 17.4); if (!v) K.add('torii', 0, -.1, -32, 19, 17.4);
  for (const [s, z] of [[-1, -6], [1, -6], [-1, -26], [1, -26]]) K.add('lentera', s * 6.7, 0, z, 1.25, 0, { glow: 1 }); dap(B, R, -4, 4, 3); return [B, S]
}
/* paruh akhir hutan kuil: pohon mati, jizo, nisan kayu, bunga higan, mata yang mengintip */
function gelap(v) {
  const B = new Geo(), S = new Signs(), R = RNG(351 + v * 29), K = B.K2; road(B, false); for (const s of [-1, 1]) { s < 0 ? B.strip(-44, .1, -5.3, .02, '#3d4630') : B.strip(5.3, .02, 44, .1, '#3d4630'); for (let i = 0; i < 20; i++) if (R() < .82) B.add(SH.box(.5, .3 + R() * .3, 1.7), { c: '#5d5d66', c2: '#85858c', p: [s * (5.7 + (R() - .5) * .12), .12, -1 - i * 2], r: [(R() - .5) * .1, (R() - .5) * .4, (R() - .5) * .2] });
    for (let i = 0; i < 9; i++) tuft(B, R() < .6 ? 'higan' : 'grass', s * (6.7 + R() * 1.6), -.05, -i * 4.4 - R() * 2, 2 + R() * .8, R, .03);
    for (let i = 0; i < 4; i++) { const n = ['mati1', 'mati2', 'mati3'][(i + v + (s > 0 ? 1 : 0)) % 3], h = 8 + R() * 3; K.add(n, s * (9.6 + R() * 1.6 + (n === 'mati2' ? 1.5 : 0)), -.2, -i * 10 - 3 - R() * 4, h * asp(n), h, { flip: s < 0, sway: .03 }) }
    for (let i = 0; i < 7; i++) { const h = 16 + R() * 6; K.add(R() < .5 ? 'cedar1' : 'cedar2', s * (14 + (i % 3) * 4 + R() * 2), -.2, -i * 5.6 - R() * 3, h * .4, h, { flip: R() < .5, sway: .05 }) }
    for (let i = 0; i < 6; i++) { const x = s * (8.5 + R() * 8), y = .7 + R() * 3.4, z = -3 - i * 6.4 - R() * 3, r = .07 + R() * .06, c = R() < .6 ? '#ff4a2e' : '#ffd84a'; for (const e of [-1, 1]) B.add(SH.sph(r, 8, 6), { c, k: 7, p: [x + e * r * 2.3, y, z], s: [1.25, .8, .5] }) } }
  K.add('jizo', v ? -7.6 : 7.6, 0, -16, 2.9, 0, { yaw: v ? .3 : -.3 }); K.add('sotoba', v ? 7.8 : -7.8, 0, -26, 2.8, 0, { yaw: v ? -.3 : .3 }); K.add('sotoba', v ? 9 : -9, 0, -30, 2.4, 0, { flip: 1 });
  K.add('torii', 0, -.1, -22, 19, 17.4); for (const [s, z] of [[-1, -8], [1, -8], [-1, -30], [1, -30]]) K.add('lentera', s * 6.7, 0, z, 1.25, 0, { glow: 1 }); return [B, S]
}
/* sambungan di awal tiap tempat, supaya ujung tanah tidak kelihatan terpotong */
const SAMBUNG = [null,
  B => { const R = RNG(7); for (const [z0, y0, z1, y1, c] of [[0, .13, 5, -1.6, '#5b7a34'], [5, -1.6, 24, -14, '#2f5a2e']]) { const N = [0, .9, .4]; B.tri([-70, y1, z1], [-5.4, y1, z1], [-5.4, y0, z0], N, c, c, 4); B.tri([-70, y1, z1], [-5.4, y0, z0], [-70, y0, z0], N, c, c, 4) } for (let i = 0; i < 34; i++) { const z = R() * 9, x = -9 - R() * 36; tuft(B, i % 3 ? 'bushA' : 'treeB', x, (z < 5 ? lerp(.13, -1.6, z / 5) : lerp(-1.6, -14, (z - 5) / 19)) - .4, z, 3 + R() * 2, R, .05) } rimbun(B, R, .5, -6.4, -26, x => Math.max(lereng(x), -3), { w0: 2.6, w1: 6.5, gap: 1.5 }); rimbun(B, R, -.2, 6.6, 26, () => .1, { w0: 2.8, w1: 9, gap: 1.6 }) },
  B => { const R = RNG(8); for (const s of [-1, 1]) { rimbun(B, R, .1, s * 5.9, s * 26, () => .0, { w0: 2.2, w1: 6.5, gap: 1.6 }); B.box(s * 25, -.5, .02, 39, .63, .08, '#a99c8a') } },
  B => { const R = RNG(9); for (const s of [-1, 1]) { tutup(B, 0, [[s < 0 ? -44 : 5.3, .08], [s < 0 ? -5.3 : 44, .08]], -.6, '#5a5a34'); rimbun(B, R, .3, s * 6.2, s * 30, () => 0, { w0: 2.4, w1: 8, gap: 1.7 }) } },
  B => { const R = RNG(10); for (const s of [-1, 1]) rimbun(B, R, .2, s * 6.3, s * 30, () => 0, { w0: 2.4, w1: 8, gap: 1.7 }) }];
const SERAM = [4080, 4790]; // bagian horor, dalam meter
function homes(v) {
  const B = new Geo(), S = new Signs(), R = RNG(401 + v * 23), K = B.K2; road(B, false); const N = [1, 2, 3, 4].map(i => 'rumah' + i);
  for (const s of [-1, 1]) { s < 0 ? B.strip(-44, .02, -5.3, .02, '#76808a') : B.strip(5.3, .02, 44, .02, '#76808a'); row(B, s, [0, 1, 2, 3].map(i => N[(i + v * 2 + (s > 0 ? 1 : 0)) % 4]), 12.2, -3, 10, 11.6, { glow: 1, yaw: .72 });
    for (let i = 0; i < 5; i++) tuft(B, pick(R, ['flower', 'bushA', 'grass']), s * (6.6 + R() * .6), 0, -i * 8 - R() * 5, 1.9 + R() * .8, R); for (let i = 0; i < 4; i++) K.add('treeB', s * (19 + R() * 6), 0, -i * 10 - R() * 5, 9, 0, { flip: R() < .5 }) }
  if (v) K.add('jemuran', 7.4, 0, -24, 3.4, 0, { yaw: -.5 }); else K.add('sepeda3', -6.6, 0, -20, 2, 0);
  poles(B, -5.95, 1, 9); for (const z of [-10, -30]) { B.box(-5.2, 5.6, z, 1.5, .1, .1, '#8f8f98'); B.box(-4.5, 5.4, z, .7, .18, .3, '#fff4c4', { k: 2 }) } return [B, S]
}
const BUILD = [[() => coast(0), () => coast(1)], [() => town(0), () => town(1)], [() => rice(0), () => rice(1)], [() => shrine(0), () => shrine(1)], [() => homes(0), () => homes(1)]];
const CHG = {}; // geometri jadi, dipakai ulang
function chunkGeo(key, fn) { if (!CHG[key]) { const [b, s] = fn(); CHG[key] = [b.build(), b.buildShadow(), s.P.length ? s.build() : null, b.K2.build(), b.D.build()] } return CHG[key] }
const zoneAt = s => { let z = 0; while (z < 4 && s >= ZONES[z + 1].s) z++; return z };
const awal = z => { const r = BUILD[z][0](); SAMBUNG[z](r[0]); return r };
const chunkFor = i => { const s = i * CH, z = zoneAt(Math.max(0, s)), v = i & 1; return i === 0 ? chunkGeo('school', () => coast(2)) : z && s === ZONES[z].s ? chunkGeo(z + '-awal', () => awal(z)) : z === 3 && s >= SERAM[0] - 40 && s < SERAM[1] ? chunkGeo('gelap-' + v, () => gelap(v)) : chunkGeo(z + '-' + v, BUILD[z][v]) };
function homeGeo() { // rumah tujuan, menutup ujung jalan
  const B = new Geo(), R = RNG(77), K = B.K2; B.strip(-44, .03, 44, .03, '#6f7a78', 4, -1.8, -40); B.strip(-44, 0, 44, 0, ROAD, 5, 8, -1.8);
  K.add('rumah1', -17.5, 0, -7, 15, 0, { glow: 1 }); K.add('rumah3', 17.5, 0, -7, 15, 0, { glow: 1 }); K.add('rumah2', 0, 0, -5, 17, 0, { glow: 1 }); for (const x of [-26, -9, 9.5, 27]) K.add('treeA', x, 0, -11, 11, 0, { flip: x > 0 }); return [B.build(), K.build()]
}
