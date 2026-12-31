/* Latar: satu lukisan per suasana, disambung pelan-pelan waktu pindah tempat. */
const SKY = { uA: { value: null }, uB: { value: null }, uM: { value: 0 }, uHA: { value: .5 }, uHB: { value: .5 }, uSea: { value: 0 }, uT: G.uT, uH: G.uH, uFog: G.uFog, uHor: { value: .3 }, uAsp: { value: 1 }, uYaw: { value: 0 }, uFov: { value: .55 }, uScl: { value: 1.2 } };
const HZ = [.583, .502, .504, .575, .657, .47, .656]; // tinggi kaki langit di tiap lukisan
const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: SKY, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `precision highp float;varying vec2 p;uniform sampler2D uA,uB;uniform vec3 uFog;uniform float uH,uM,uHA,uHB,uSea,uT,uHor,uAsp,uYaw,uFov,uScl;${NOISE}
  void main(){ float y=(p.y-uHor)*uFov, x=p.x*uAsp*uFov; vec2 s=vec2(.5+(x+uYaw)/(uScl*1.7778),-y/uScl);
    vec3 a=texture2D(uA,vec2(s.x,clamp(s.y+uHA,.002,.998))).rgb, b=texture2D(uB,vec2(s.x,clamp(s.y+uHB,.002,.998))).rgb; vec3 c=mix(a,b,uM);
    if(y<0.&&uSea>0.){ float d=-y; vec2 g=vec2((x+uYaw)*230.,d*520./(1.+d*2.)),gi=floor(g); float r=h2(gi); float pt=smoothstep(.45,.75,vn(vec2((x+uYaw)*3.+2.,d*11.))); c+=step(.982,r)*pt*step(.4,fract(r*37.+uT*(.25+r)))*step(.25,1.-length(fract(g)-.5))*.5*uSea; }
    c=mix(c,uFog,uH*exp(-max(0.,y+.02)*9.)*.75);
    gl_FragColor=vec4(c,1.); }`
})); skyMesh.renderOrder = -10; skyMesh.frustumCulled = false;
/* Suasana tiap babak. tint = warna cahaya di lukisan, lit/shade = untuk benda 3D */
const MOOD = [
  { lit: '#fffaf0', shade: '#7f90c6', fog: '#8cc4ee', tint: '#ffffff', land: 0, night: 0 },
  { lit: '#fff6e2', shade: '#8a93c4', fog: '#c4dff0', tint: '#fffdf6', land: 1, night: 0 },
  { lit: '#ffeac0', shade: '#a58ab0', fog: '#f0cf9c', tint: '#ffeccc', land: 1, night: 0 },
  { lit: '#cfa395', shade: '#5b4f78', fog: '#a9607a', tint: '#dba59a', land: 1, night: .45 },
  { lit: '#8189ad', shade: '#3d4468', fog: '#2c3a74', tint: '#8791c4', land: 1, night: 1 },
  { lit: '#66769a', shade: '#1f2740', fog: '#16242f', tint: '#7c8bad', land: 1, night: 1 }, // seram
  { lit: '#8a97ad', shade: '#2b3448', fog: '#4a5a68', tint: '#7f8ca3', land: 0, night: .5 } // badai kaiju
];
const MOODC = MOOD.map(m => { const o = {}; for (const k in m) o[k] = typeof m[k] === 'string' ? new THREE.Color(m[k]) : m[k]; return o });
function setMood(a, b, t) {
  const A = MOODC[a], B = MOODC[b]; G.uLit.value.lerpColors(A.lit, B.lit, t); G.uShade.value.lerpColors(A.shade, B.shade, t); G.uFog.value.lerpColors(A.fog, B.fog, t); G.uTint.value.lerpColors(A.tint, B.tint, t);
  G.uNight.value = lerp(A.night, B.night, t); SKY.uA.value = SKY.tex[a]; SKY.uB.value = SKY.tex[b]; SKY.uM.value = t; SKY.uHA.value = HZ[a]; SKY.uHB.value = HZ[b]; SKY.uSea.value = 1 - lerp(A.land, B.land, t)
}
