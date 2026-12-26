// maglia3d.js — i tre capi veri: cartamodello Gildan cucito e lasciato cadere in Blender, poi compresso in poche forme base che qui si muovono dal vivo.
// Lo usano negozio.js (home) e capo.js (scheda prodotto). I file li fa motion-lab/zack-vivo/capi3d/. Gli occhi stampati guardano, sbattono, si chiudono.
import * as THREE from 'three';
const st = (x, a, b) => Math.min(b, Math.max(a, x)), HZ = 30, TIPI = { int16: Int16Array, int8: Int8Array, uint8: Uint8Array, uint16: Uint16Array }, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const TAGLIE = { S: .94, M: 1, L: 1.035, XL: 1.065, '2XL': 1.09, '3XL': 1.115, '4XL': 1.14, '5XL': 1.16 };
// dove sta la faccia, in cm sul cartamodello: larga w, quanto sotto il collo davanti (f) e dietro (b)
const STAMPA = { tee: { w: 23.9, f: 14.8 }, crewneck: { w: 23.9, f: 15.1 }, hoodie: { w: 27.2, f: 15.2, b: 14.5 } };
export const PERNO = .109, SCALA = 1.36;          // il gancio nel modello (metri); un capo e' alto circa 1
const memo = new Map();
export function forma(n) { if (!memo.has(n)) memo.set(n, leggi(n).catch((e) => { memo.delete(n); throw e; })); return memo.get(n); }
async function leggi(n) {
  const giu = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} ${r.status}`); return r; }, base = `/zack/vivo/capi/3d/${n}`, [info, buf] = await Promise.all([giu(base + '.json').then((r) => r.json()), giu(base + '.bin').then((r) => r.arrayBuffer())]);
  const crudo = (k) => { const s = info.schema[k]; return [new TIPI[s.t](buf, s.off, s.n), s]; }, f = (k, max) => { const [a, s] = crudo(k), o = new Float32Array(a.length), q = (s.s ?? 1) / max; for (let i = 0; i < o.length; i++) o[i] = a[i] * q; return o; }, A = (a, c) => new THREE.BufferAttribute(a, c);
  const K = info.K, g = new THREE.BufferGeometry(), dp = [], dn = []; g.setAttribute('position', A(f('pos', 32767), 3)); g.setAttribute('normal', A(f('nor', 127), 3)); g.setAttribute('cm', A(f('uv', 32767), 2)); g.setAttribute('bordo', A(f('bordo', 32767), 4)); g.setAttribute('ombra', A(f('ao', 255), 2)); g.setAttribute('pezzo', A(Float32Array.from(crudo('pezzo')[0]), 1)); g.setIndex(A(crudo('idx')[0], 1));
  for (let k = 0; k < K; k++) { dp.push(A(f('dp' + k, info.schema['dp' + k].t === 'int16' ? 32767 : 127), 3)); dn.push(A(f('dn' + k, 127), 3)); } if (K) { g.morphAttributes.position = dp; g.morphAttributes.normal = dn; g.morphTargetsRelative = true; } if (info.schema.osso) g.setAttribute('osso', A(f('osso', 127), 3));
  const gr = new THREE.BufferGeometry(); gr.setAttribute('position', A(f('gpos', 32767), 3)); gr.setIndex(A(crudo('gidx')[0], 1)); gr.computeVertexNormals();
  return { n, info, K, geo: g, gruccia: gr, M: Float32Array.from(info.din.flat()), NC: info.din[0].length, umax: info.umax };
}
// ---------- cose comuni: la trama del cotone (colonne di V) e lo studio che si riflette
let TR = null; function trama() {
  if (TR) return TR; const n = 256, H = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x / n * 8) % 1, a = Math.abs(u - .5) * 2, v = ((y / n * 10) + a * .85) % 1; H[y * n + x] = Math.sin(Math.PI * v) ** .7 * (1 - .75 * Math.abs((a - .5) * 2) ** 3) * (.9 + .1 * Math.sin(x * 12.9898 + y * 78.233)); }
  const D = new Uint8Array(n * n * 4), h = (a, b) => H[((b + n) % n) * n + (a + n) % n]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; D[i] = st(128 + (h(x - 1, y) - h(x + 1, y)) * 190, 0, 255); D[i + 1] = st(128 + (h(x, y - 1) - h(x, y + 1)) * 190, 0, 255); D[i + 2] = h(x, y) * 255; D[i + 3] = 255; }
  TR = new THREE.DataTexture(D, n, n); TR.wrapS = TR.wrapT = THREE.RepeatWrapping; TR.generateMipmaps = true; TR.minFilter = THREE.LinearMipmapLinearFilter; TR.magFilter = THREE.LinearFilter; TR.anisotropy = 8; TR.needsUpdate = true; return TR;
}
const studi = new WeakMap(); function studio(R) {
  if (studi.has(R)) return studi.get(R); const s = new THREE.Scene(), box = (x, y, z, w, h, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(9, 16, 12), new THREE.MeshBasicMaterial({ color: 0x2a2621, side: 1 }))); box(-4, 4, 4, 4, 4, '#fff1dc', 9); box(5, 1, 1.5, 1.2, 6, '#fffaf2', 7); box(0, 6, -2, 6, 2, '#ffffff', 3); box(0, -5, 3, 6, 3, '#c4a35a', .8);
  const p = new THREE.PMREMGenerator(R), t = p.fromScene(s, .03).texture; p.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); studi.set(R, t); return t;
}
const facce = new WeakMap(); function faccia(R) { if (!facce.has(R)) { const t = new THREE.TextureLoader().load('/zack/vivo/capi/3d/faccia.webp'); t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); facce.set(R, t); } return facce.get(R); }

const VERT = 'attribute vec2 cm; attribute vec4 bordo; attribute vec2 ombra; attribute float pezzo; varying vec2 vCm; varying vec4 vBd; varying vec2 vOm; varying float vPz;\n';
// le felpe non hanno forme base: il busto si inclina e si torce, maniche e cappuccio ruotano dalla cucitura, i lacci dondolano
const OSSA = `attribute vec3 osso; uniform vec3 uB, uMD, uMS, uC, uF, uSp, uCo;
mat3 giro(vec3 a){ float cx=cos(a.x), sx=sin(a.x), cz=cos(a.z), sz=sin(a.z); return mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx)*mat3(cz,sz,0., -sz,cz,0., 0.,0.,1.); }
void muovi(inout vec3 p, inout vec3 n){
  if (abs(osso.x)>.004) { vec3 q=vec3(uSp.x*sign(osso.x),uSp.yz); mat3 g=giro((osso.x>0.?uMD:uMS)*abs(osso.x)); p=q+g*(p-q); n=g*n; }
  if (osso.y>.004) { mat3 g=giro(uC*osso.y); p=uCo+g*(p-uCo); n=g*n; }
  p.xz+=uF.xy*osso.z*osso.z; float h=max(0.,.02-p.y)/.62, a=uB.z*h*h*(1.-.6*abs(osso.x)), c=cos(a), s=sin(a); p.xz+=uB.xy*h*h; n.y+=2.*h/.62*dot(uB.xy,n.xz); mat2 t=mat2(c,-s,s,c); p.xz=t*p.xz; n.xz=t*n.xz; n=normalize(n); }
`;
const FRAG = `varying vec2 vCm; varying vec4 vBd; varying vec2 vOm; varying float vPz; uniform sampler2D uTrama, uFac; uniform vec4 uSt; uniform vec2 uO; uniform float uL, uVivi; uniform vec3 uTg;
float rumore(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(12.9,78.2)),dot(i+vec2(1,0),vec2(12.9,78.2)),dot(i+vec2(0,1),vec2(12.9,78.2)),dot(i+vec2(1,1),vec2(12.9,78.2))))*43758.5); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
float riga(float d, float c, float w){ float fw=max(fwidth(d),1e-4); return clamp((w-abs(d-c))/fw+.5,0.,1.)*min(1.,w*2./fw+.25); }
// la faccia: q in larghezze di stampa. Le pupille e le palpebre le disegna lui
float inchiostro(){ float die=step(.5,vPz); vec2 q=vec2(vCm.x*mix(1.,-1.,die)/uSt.x+.5, (vCm.y-mix(uSt.y,uSt.z,die))/uSt.x); vec4 t=texture2D(uFac, clamp(vec2(q.x,1.-q.y/.44140625),0.,1.));
  float ink=t.r*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,.316)*step(vPz,1.5)*mix(uSt.w,1.-uSt.w,die); vec2 P=q*740.; float s=P.x<370.?1.:-1.; float X=s>0.?P.x:740.-P.x, lid=mix(0.,27.,(X-5.)/261.), y=mix(lid,148.,uL), fw=max(fwidth(P.y),.6);
  vec2 c=vec2(201.+uO.x*s, 30.3+uO.y); float occhio=step(.5,t.g); ink*=1.-occhio*(1.-smoothstep(31.-fw,31.+fw,length(vec2(X,P.y)-c))); ink*=mix(1., smoothstep(y-fw,y+fw,P.y), occhio*step(.004,uL)); return ink; }
float tasca(vec2 p){ float b=uTg.x-uTg.y-.2, a=uTg.x-uTg.y-21., x=abs(p.x); return min(min(16.5-x,p.y-a),(10.5+(p.y-a)*.62-x)*.85); }
`;
// luci sue, non quelle della scena: il nero ha bisogno di una lampada radente per far leggere le pieghe
const LUCI = `vec3 geometryPosition=-vViewPosition; vec3 geometryNormal=normal; vec3 geometryViewDir=normalize(vViewPosition); vec3 geometryClearcoatNormal=vec3(0.); IncidentLight directLight; directLight.visible=true;
#define LUCE(d,c) directLight.direction=normalize((viewMatrix*vec4(d,0.)).xyz); directLight.color=c; RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
LUCE(vec3(-1.9,1.5,1.25), vec3(3.0,2.92,2.8)) LUCE(vec3(1.7,.5,-1.1), vec3(3.4,2.9,2.0)) LUCE(vec3(-1.8,.1,-1.2), vec3(2.2,1.9,1.35)) LUCE(vec3(.6,.1,2.4), vec3(.62,.61,.60))
vec3 iblIrradiance=vec3(0.); vec3 irradiance=vec3(.10,.095,.088); vec3 radiance=vec3(0.); vec3 clearcoatRadiance=vec3(0.);
`;
function cotone(R, U, dentro, felpa) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x19191b, roughness: .94, sheen: .6, sheenRoughness: .5, sheenColor: new THREE.Color(0x6b655c), side: dentro ? THREE.BackSide : THREE.FrontSide, envMap: studio(R), envMapIntensity: .5, toneMapped: false }); m.customProgramCacheKey = () => `capo${dentro ? 1 : 0}${felpa ? 1 : 0}`;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = VERT + (felpa ? OSSA : '') + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + (felpa ? '\n{ vec3 p0=position; muovi(p0, objectNormal); }' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (felpa ? 'vec3 n0=normal; muovi(transformed, n0);\n' : '') + 'vCm=cm; vBd=bordo*vec4(8.,128.,2.,8.); vOm=ombra; vPz=pezzo;').replace('#include <project_vertex>', dentro ? '#include <project_vertex>\n{ vec4 z4=projectionMatrix*(mvPosition-vec4(0.,0.,.045,0.)); gl_Position.z=z4.z/z4.w*gl_Position.w; }' : '#include <project_vertex>');
    s.fragmentShader = FRAG + `#define FUORI ${dentro ? 0 : 1}.\n#define FELPA ${felpa ? 1 : 0}.\n` + s.fragmentShader.replace('#include <map_fragment>', `
      vec4 tr=texture2D(uTrama, vCm*1.45); float macro=1.-smoothstep(.012,.06,fwidth(vCm.x)+fwidth(vCm.y)); vec3 stoffa=diffuse; stoffa*=mix(1.,mix(.66,1.12,tr.b),.16+.84*macro)*(.985+.03*rumore(vCm*vec2(7.,3.))); stoffa*=1.+macro*mix(.9,4.4,smoothstep(.2,.85,tr.b))*.55;
      float col=smoothstep(1.4,1.6,vBd.z), orl=smoothstep(.6,.8,vBd.z)*(1.-col), d=vBd.x, arco=vBd.y, corpo=step(vPz,3.5), fili=step(vPz,5.5), costa=FELPA*corpo*orl, liscio_=orl*(1.-costa);
      float inRib=max(col*(1.-smoothstep(1.98,2.04,d)), costa*(1.-smoothstep(uTg.y-.35,uTg.y-.1,d)))*fili, passo=mix(.26,.42,costa), rib=.5+.5*sin(arco*6.2832/passo), fr=fwidth(arco)/passo; stoffa*=1.-inRib*mix(.42*(1.-rib),.14,clamp(fr*1.6,0.,1.));
      float punto=mix(.55,smoothstep(.18,.32,abs(fract(arco/.32)-.5)),clamp(1.-fwidth(arco)*4.,0.,1.)), filo=(riga(d,1.95,.035)+riga(d,2.35,.035))*liscio_+riga(d,2.28,.035)*col+riga(d,uTg.y+.35,.035)*costa; stoffa*=1.-.34*riga(d,2.04,.05)*col-.45*riga(d,uTg.y-.15,.14)*costa-.10*riga(d,2.15,.26)*liscio_; stoffa=mix(stoffa,stoffa*1.32+.02,clamp(filo*punto,0.,1.)*.75);
      stoffa*=1.-.42*riga(vBd.w,0.,.07)*fili;
      if (uTg.z>.5 && vPz<.5 && vCm.y<uTg.x-uTg.y) { float k=tasca(vCm); stoffa*=1.-.72*exp(-pow((k+.3)/.42,2.)); stoffa*=1.+.10*step(0.,k); float c2=(riga(k,.35,.035)+riga(k,1.,.035))*mix(.5,smoothstep(.18,.32,abs(fract((vCm.x+vCm.y)/.4)-.5)),clamp(1.-fwidth(vCm.y)*4.,0.,1.)); stoffa=mix(stoffa,stoffa*1.4+.02,clamp(c2,0.,1.)*.8); }
      float ink=inchiostro()*FUORI, grana=mix(1.,mix(.86,1.05,tr.b),.2+.8*macro); stoffa=mix(stoffa,vec3(.905,.863,.785)*grana,ink);
      { vec2 e=vec2((vCm.x+3.5)/10.6,(vCm.y-${felpa ? '3.2' : '3.0'})/10.6); float lc=texture2D(uFac,vec2(e.x*.42,1.-(648.+e.y*860.)/904.)).r*step(0.,e.x)*step(e.x,.75)*step(0.,e.y)*step(e.y,.27)*(1.-FUORI)*step(.5,vPz)*step(vPz,1.5); stoffa=mix(stoffa,vec3(.78,.74,.66),lc); }
      diffuseColor.rgb=stoffa;`)
      .replace('#include <normal_fragment_maps>', '{ vec3 a1=dFdx(-vViewPosition), a2=dFdy(-vViewPosition); vec2 c1=dFdx(vCm), c2=dFdy(vCm); vec3 Tg=a1*c2.y-a2*c1.y, Bg=-a1*c2.x+a2*c1.x; float iv=inversesqrt(max(max(dot(Tg,Tg),dot(Bg,Bg)),1e-20)); vec2 pn=(tr.rg-.5)*2.*mix(.16,1.5,macro)*(1.-.45*ink); pn.x+=inRib*cos(arco*6.2832/passo)*.9*clamp(1.-fr*2.,0.,1.); normal=normalize(normal+(Tg*iv*pn.x+Bg*iv*pn.y)*.55); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.74,ink);').replace('#include <lights_fragment_begin>', LUCI)
      .replace('#include <aomap_fragment>', 'float om=FUORI>.5?vOm.x:vOm.y*.75; reflectedLight.indirectDiffuse*=om*om; reflectedLight.directDiffuse*=mix(1.,om,.7); reflectedLight.indirectSpecular*=om; reflectedLight.directSpecular*=om;'); };
  return m;
}
const _v = V(), _w = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
/** Un capo appeso. `g` va dentro un gruppo che si sposta, gira (yaw) e dondola (ang): `vive` legge quel moto e ci fa andare dietro la stoffa. */
export class Capo3D {
  constructor(R, F, oro) {
    const S = STAMPA[F.n], T = F.info.taglio, felpa = F.n !== 'tee'; this.F = F; this.U = { uTrama: { value: trama() }, uFac: { value: faccia(R) }, uSt: { value: new THREE.Vector4(S.w, S.f, S.b ?? S.f, 1) }, uO: { value: new THREE.Vector2() }, uL: { value: 0 }, uTg: { value: V(T.orlo, T.costa, T.cappuccio) } }; if (felpa) { for (const k of ['uB', 'uMD', 'uMS', 'uC', 'uF']) this.U[k] = { value: V(0, 0, 0) }; this.U.uSp = { value: V(...F.info.spalla) }; this.U.uCo = { value: V(...F.info.collo) }; this.o = PENDOLI.map((p) => ({ p, x: 0, v: 0, x0: 0 })); }
    this.g = new THREE.Group(); this.g.scale.setScalar(SCALA); this.mat = [cotone(R, this.U, false, felpa), cotone(R, this.U, true, felpa)]; this.corpo = new THREE.Mesh(F.geo, this.mat[0]); this.dentro = new THREE.Mesh(F.geo, this.mat[1]); this.dentro.morphTargetInfluences = this.corpo.morphTargetInfluences;
    this.ap = new THREE.Group(); this.ap.add(new THREE.Mesh(F.gruccia, oro), new THREE.Mesh(GANCIO ??= new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .02], [0, .055], [.004, .070], [.019, .082], [.026, .104], [.018, .125], [0, .133], [-.018, .127], [-.026, .112]].map(([x, y]) => V(x, y, 0))), 60, .0036, 10), oro));
    for (const m of [this.corpo, this.dentro, this.ap]) { m.position.y = -PERNO; m.traverse((o) => { o.frustumCulled = false; }); this.g.add(m); } this.q = new Float32Array(F.K); this.q0 = new Float32Array(F.K); this.d = new Float32Array(F.K); this.nd = new Float32Array(F.K); this.acc = 0; this.t = Math.random() * 40; this.s = null;
  }
  /** davanti = dove sta la stampa */
  lato(davanti) { this.U.uSt.value.w = davanti ? 1 : 0; }
  butta() { this.mat.forEach((m) => m.dispose()); }
  passo(x, y, z, yaw, ang, aria) {
    const { M, NC, K, umax } = this.F, li = (a, m) => st(a, -m, m), s = this.s ||= { x, y, z, vx: 0, vy: 0, vz: 0, yaw, w: 0, ang, vr: 0 }; if (Math.hypot(x - s.x, y - s.y) > .5) Object.assign(s, { x, y, z, vx: 0, vy: 0, vz: 0 });
    const vx = li((x - s.x) * HZ, 3), vy = li((y - s.y) * HZ, 3), vz = li((z - s.z) * HZ, 3), ax = li((vx - s.vx) * HZ, 11), ay = li((vy - s.vy) * HZ, 9), az = li((vz - s.vz) * HZ, 9); let dy = yaw - s.yaw; if (Math.abs(dy) > 2.5) dy = 0; const w = li(dy * HZ, 8), al = li((w - s.w) * HZ, 18), vr = li((ang - s.ang) * HZ, 6), rl = li((vr - s.vr) * HZ, 30); Object.assign(s, { x, y, z, vx, vy, vz, yaw, w, ang, vr });
    _q.setFromEuler(_e.set(0, yaw, ang, 'ZYX')).invert(); _v.set(ax, ay + 9.81, az).applyQuaternion(_q); _w.set(vx, vy, vz).applyQuaternion(_q); const f = this.t += 1 / HZ, u = [_v.x + aria * (.35 * Math.sin(f * 1.3) + .2 * Math.sin(f * 2.9 + 1)), -_v.z + aria * (.5 * Math.sin(f * .9 + 2) + .3 * Math.sin(f * 2.3)), _v.y - 9.81, al / 20, w * w / 20, w * Math.abs(w) / 20, w / 5, _w.x, -_w.z, -_w.z * Math.abs(_w.z), -rl / 20]; for (let j = 0; j < 11; j++) u[j] = li(u[j], (umax[j] ?? 99) * 1.1);
    if (this.o) { this.ossa(_v, w, al, f, aria); return; }
    const { q, d, nd } = this; this.q0.set(q); for (let k = 0; k < K; k++) { const r = k * NC; let v = 0; for (let j = 0; j < K; j++) v += M[r + j] * q[j] + M[r + K + j] * d[j]; for (let j = 0; j < 11; j++) v += M[r + 2 * K + j] * u[j]; nd[k] = v; } for (let k = 0; k < K; k++) { d[k] = nd[k]; let v = q[k] + d[k]; const a = Math.abs(v); if (a > 2) v = Math.sign(v) * (2 + .6 * Math.tanh((a - 2) / .6)); q[k] = v; }
  }
  ossa(a, w, al, f, aria) {
    const x = -a.x / 9.81, z = -a.z / 9.81, giu = w * w * .035, d = al * .03 + w * .07, s1 = aria * .035 * Math.sin(f * 1.1), s2 = aria * .03 * Math.sin(f * .83 + 2);
    const m = [x * .30 + s1 * .2, z * .22 + s2 * .2, -al * .012 - w * .03 + s1 * .5, x * .9 + giu + s2, -x * .9 + giu + s1, z * .8 + d + s1, z * .8 - d + s2, z * .5, x * .4, x * .16 + s1 * .1, Math.max(0, z * .16) + s2 * .1];
    this.o.forEach((o, i) => { const [hz, sm, lo, hi] = o.p, k = (2 * Math.PI * hz) ** 2; o.x0 = o.x; for (let q = 0; q < 4; q++) { o.v += ((st(m[i], lo, hi) - o.x) * k - o.v * 2 * sm * Math.sqrt(k)) / HZ / 4; o.x += o.v / HZ / 4; } if (o.x < lo || o.x > hi) { o.x = st(o.x, lo, hi); o.v *= -.25; } });
  }
  posa(a) { const [bx, bz, tw, mD, mS, fD, fS, cz, cx, lx, lz] = this.o.map((o) => o.x0 + (o.x - o.x0) * a), U = this.U; U.uB.value.set(bx, bz, tw); U.uMD.value.set(-fD, 0, mD); U.uMS.value.set(-fS, 0, -mS); U.uC.value.set(cz, 0, -cx); U.uF.value.set(lx, lz, 0); }
  /** misure del mondo: posizione, giro e dondolio del gruppo; `metri` = quanti metri di stoffa vale un'unita' di mondo */
  vive(dt, x, y, z, yaw, ang, metri = .7, aria = 1) { this.acc = Math.min(.1, this.acc + dt); while (this.acc >= 1 / HZ) { this.acc -= 1 / HZ; this.passo(x * metri, y * metri, z * metri, yaw, ang, aria); } const a = this.acc * HZ; if (this.o) return this.posa(a); const m = this.corpo.morphTargetInfluences; for (let k = 0; k < this.F.K; k++) m[k] = this.q0[k] + (this.q[k] - this.q0[k]) * a; }
  /** dove guardano (-1…1) e quanto sono chiusi gli occhi */
  occhi(ox, oy, chiuso) { this.U.uO.value.set(ox * 34, oy > 0 ? 6 - oy * 8 : 6 - oy * 26); this.U.uL.value = chiuso; }
}
let GANCIO = null;
// [Hz, smorzamento, minimo, massimo]: busto di lato, avanti, torsione · manica destra e sinistra in fuori, poi avanti · cappuccio avanti, di lato · lacci
const PENDOLI = [[1.5, .22, -.14, .14], [1.5, .25, -.07, .09], [1.2, .2, -.45, .45], [1.05, .2, -.03, .85], [.97, .2, -.03, .85], [1.0, .2, -.6, .6], [1.1, .2, -.6, .6], [1.9, .25, -.16, .16], [1.8, .25, -.14, .14], [1.5, .12, -.06, .06], [1.4, .14, -.002, .06]];
