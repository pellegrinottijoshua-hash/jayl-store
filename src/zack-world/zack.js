// zack.js — il corpo: carica zack.bin (esportato da blender-regia/zack-rig/web.py), pelo a strati, occhi, palpebre, scheletro, piuma viva.
// Assi del modello come in Blender: x = la SUA sinistra (destra di chi guarda), -y = davanti, z = alto. Misure in metri: Zack è alto 0,94.
import * as THREE from 'three';
const TIPI = { float32: Float32Array, int8: Int8Array, uint8: Uint8Array, uint16: Uint16Array, int16: Int16Array };
const V = (x, y, z) => new THREE.Vector3(x, y, z), GR = Math.PI / 180;
export const ALLUNGA = 1.42;          // il braccio non si allunga mai più di così: il resto della strada la fa il corpo
export const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------- pelo a strati: ogni strato è una copia un po' più in fuori, pettinata come il pelo vero
const luci = { uChiave: { value: V() }, uControD: { value: V() }, uControS: { value: V() } };
function pelo(m, cella, chiaro = 1, misto = 1, alza = { value: new THREE.Vector2() }) {          // misto 1 = ciocche ben divise, 0 = velluto
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, luci, { uCella: { value: cella }, uChiaro: { value: chiaro }, uMisto: { value: misto }, uAlza: alza });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float guscio; attribute vec4 verso; attribute vec2 peloA; attribute float ombra, ombra2; uniform vec2 uAlza;
      varying vec3 vP, vTan; varying float vH, vL, vT, vO;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      float zAl = position.x > 0. ? uAlza.x : uAlza.y; vH = guscio; vL = peloA.x * .03 * mix(1., .55, zAl * smoothstep(.04, .30, ombra2 - ombra)); vT = peloA.y; vP = position; vO = mix(ombra, ombra2, zAl);          // alzando il braccio, l'ombra dell'ascella se ne va con lui

      float zc = min(.97, length(verso.xyz)), zn = sqrt(1. - zc * zc);
      transformed += normal * vL * guscio * zn + verso.xyz * vL * pow(guscio, 1.3);
      vec3 zt = verso.xyz * (.4 + guscio) + normal * zn * .8;
      #ifdef USE_SKINNING
        zt = (skinMatrix * vec4(zt, 0.)).xyz;
      #endif
      vTan = normalMatrix * zt;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uChiave, uControD, uControS; uniform float uCella, uChiaro, uMisto; varying vec3 vP, vTan; varying float vH, vL, vT, vO; float zCiocca;
      float zh(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float filo(vec3 T, vec3 L, vec3 V, float e) { float d = dot(T, normalize(L + V)); return pow(max(0., 1. - d * d), e); }`)
      .replace('#include <color_fragment>', `
      vec3 q = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6) * (vP / uCella), c = floor(q); float r = zh(c); vec3 f = fract(q) - .5 - (vec3(zh(c + 7.1), zh(c + 3.7), zh(c + 11.3)) - .5) * .5;
      float lu = .40 + .60 * r; r = mix(.5, r, uMisto); zCiocca = r;
      if (vH > 0. && (vL < .0010 || lu < vH || length(f) * 2. > mix(1.5, .42, vH / lu))) discard;
      diffuseColor.rgb = mix(vec3(.0125, .0122, .0145), vec3(.0350, .0335, .0390), clamp(vT * .75 + .35 * r, 0., 1.)) * mix(mix(.9, .55, uMisto), mix(1., 1.30, uMisto), vH) * uChiaro;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 T = normalize(vTan), W = normalize(vViewPosition), N = normalize(vNormal); float punta = mix(mix(.7, .25, uMisto), mix(.8, 1.25, uMisto), vH) * (.55 + .9 * zCiocca);
        reflectedLight.directSpecular += punta * vO * (vec3(.054, .053, .057) * filo(T, uChiave, W, 7.) * smoothstep(-.35, .95, dot(N, uChiave))
          + vec3(.52, .27, .145) * filo(T, uControD, W, 5.) * smoothstep(-.30, .75, dot(N, uControD)) * pow(1. - max(0., dot(N, W)), 3.2)
          + vec3(.36, .195, .11) * filo(T, uControS, W, 5.) * smoothstep(-.30, .75, dot(N, uControS)) * pow(1. - max(0., dot(N, W)), 3.2)); }
      reflectedLight.directDiffuse *= vO; reflectedLight.indirectDiffuse *= vO;`);
  };
  m.customProgramCacheKey = () => 'zack-pelo'; return m;
}
function strati(geo, n) {          // tutti gli strati in un disegno solo
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  g.morphAttributes = geo.morphAttributes; g.morphTargetsRelative = true; g.instanceCount = n + 1;
  g.setAttribute('guscio', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n + 1 }, (_, i) => i / n), 1)); return g;
}
const conOmbra = (m) => { m.onBeforeCompile = (sh) => {          // pezzi lisci: ombra delle pieghe già calcolata, un punto alla volta
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ombra; varying float vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = ombra;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vO;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vO; reflectedLight.directDiffuse *= mix(vO, 1., .45);');
}; m.customProgramCacheKey = () => 'zack-liscio'; return m; };

// ---------------------------------------------------------------- occhio e palpebra: stesse formule del modello
function matOcchio(lato) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .30, clearcoat: 1, clearcoatRoughness: .10 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <color_fragment>', `
      vec3 n = normalize(vQ); float g = degrees(acos(clamp(-n.y, -1., 1.))), w = max(.35, fwidth(g));
      vec3 panna = vec3(1., .807, .651), giu = mix(vec3(.672, .539, .413), vec3(.855, .760, .658), smoothstep(-.60, -.28, n.z)); giu = mix(giu, vec3(1.), smoothstep(-.28, .10, n.z));
      vec3 iris = mix(vec3(.0015, .0012, .0012), vec3(.010, .0055, .004), smoothstep(10.2, 12.8, g)); diffuseColor.rgb = mix(iris, panna * giu, smoothstep(14.2 - w, 14.2 + w, g));`)
      // la finestra di luce nella pupilla, come nel render
      .replace('#include <opaque_fragment>', `{ vec3 l = normalize(vQ); vec2 k = degrees(asin(clamp(l.xz, -1., 1.))) - vec2(uLato * -1.2, 5.2); outgoingLight += vec3(1., .97, .93) * .75 * smoothstep(4.6, 1.2, length(k)) * step(l.y, 0.); }\n#include <opaque_fragment>`);
    sh.uniforms.uLato = { value: lato }; sh.fragmentShader = 'uniform float uLato;\n' + sh.fragmentShader;
  }; return m;
}
class Palpebra {
  constructor(R, su, mat) {
    this.su = su; const N = 56, sp = su ? .0075 : .0022, r = R - (su ? 0 : .0012), P = []; for (let i = 0; i < 18; i++) P.push([i / 17, r, 0, 1]);
    for (let i = 0; i < 5; i++) { const a = .3 + i / 4 * (Math.PI - .6); P.push([1, r - sp / 2 + sp / 2 * Math.cos(a), sp / 2 * Math.sin(a) / r, 0]); } for (let i = 0; i < 5; i++) P.push([1 - i * .11, r - sp, 0, 0]);
    this.P = P; this.N = N; const n = P.length * N, g = new THREE.BufferGeometry(), I = []; const at = (k, d) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * d), d));
    at('position', 3); at('normal', 3); at('verso', 4); at('peloA', 2); at('ombra', 1);
    for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N, c = a + N, d = b + N; su ? I.push(a, c, d, a, d, b) : I.push(a, d, c, a, b, d); }
    g.setIndex(I); this.g = g; this.mesh = new THREE.Mesh(strati(g, 5), mat); this.mesh.frustumCulled = false; this.q = 9; this.quota(su ? .0225 : -.09);
  }
  quota(q) {
    if (Math.abs(q - this.q) < 1e-5) return; this.q = q; const { P, N, su, g } = this, v = su ? 1 : -1, R = P[0][1], c = Math.min(.995, Math.max(-.995, q * v / R)), A = g.attributes; let k = 0;
    for (const [s, r, dt, fuori] of P) { const th = Math.max(0, s * Math.acos(c) + dt), sn = Math.sin(th), cz = Math.cos(th) * v;
      for (let j = 0; j < N; j++, k++) { const a = j / N * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a); A.position.setXYZ(k, r * sn * x, r * sn * y, r * cz); A.normal.setXYZ(k, sn * x * (fuori || .5), sn * y * (fuori || .5), fuori ? cz : -v);
        A.verso.setXYZW(k, .8 * Math.cos(th) * x, .8 * Math.cos(th) * y, -.8 * sn * v, 0); A.peloA.setXY(k, fuori ? .13 * (1 - .75 * ss(.85, 1, s)) : 0, .38); A.ombra.setX(k, su ? .75 + .25 * ss(-.35, .55, -y * sn + .4 * Math.abs(x)) : .5); } }
    for (const n of ['position', 'normal', 'verso', 'peloA', 'ombra']) A[n].needsUpdate = true;
  }
}

// ---------------------------------------------------------------- piuma: 5 segmenti con la loro inerzia (stessa molla di vita.py)
const HZ = [5.2, 5.8, 5.4, 4.9, 4.4];          // un filo più rigida che nel video: qui cammina spesso
class Piuma {
  constructor(ossa, info) {
    this.b = [1, 2, 3, 4, 5].map((i) => ossa['piuma' + i]); this.base = ossa.piuma0; const I = [1, 2, 3, 4, 5].map((i) => info['piuma' + i]);
    this.d = I.map((o) => V(...o.coda).sub(V(...o.testa))); this.L = this.d.map((d) => d.length()); this.d.forEach((d) => d.normalize());
    this.n = V(0, -1, 0).applyEuler(new THREE.Euler(-17 * GR, 8 * GR, -12 * GR, 'YXZ')); this.P = null; this.T = 0;
  }
  passo(dt) {          // dt già piccolo; lavora nello spazio del mondo di Zack
    this.T += dt; const p = V(), F = new THREE.Quaternion(), s = V(); this.base.updateWorldMatrix(true, false); this.base.matrixWorld.decompose(p, F, s); const nuovo = !this.P; if (nuovo) { this.P = []; this.W = []; this.PT = []; }
    for (let i = 0; i < 5; i++) {
      const d0 = this.d[i].clone().applyQuaternion(F), n = this.n.clone().applyQuaternion(F), L = this.L[i] * s.x, tgt = p.clone().addScaledVector(d0, L); if (nuovo || this.P[i].distanceTo(tgt) > .3) { this.P[i] = tgt.clone(); this.W[i] = V(); this.PT[i] = tgt.clone(); }
      const vt = tgt.clone().sub(this.PT[i]).divideScalar(dt); this.PT[i] = tgt.clone(); const e = this.P[i].clone().sub(tgt), en = n.clone().multiplyScalar(e.dot(n)), ep = e.clone().sub(en), vr = this.W[i].clone().sub(vt), vn = n.clone().multiplyScalar(vr.dot(n)), vp = vr.clone().sub(vn), k = 2 * Math.PI * HZ[i], f = i / 4;
      const aria = (1.1 + 2.6 * f) * (Math.sin(2 * Math.PI * .62 * this.T - 1.7 * f) + .55 * Math.sin(2 * Math.PI * 1.37 * this.T + .8 - 2.4 * f));
      const a = en.addScaledVector(ep, 3.2).multiplyScalar(-k * k).addScaledVector(vn, -2 * k * .82).addScaledVector(vp, -2 * k * .8).addScaledVector(n, aria - this.W[i].dot(n) * (1.2 + 2.2 * f));
      this.W[i].addScaledVector(a, dt); const v = this.P[i].clone().addScaledVector(this.W[i], dt).sub(p).normalize(); const c = Math.min(1, Math.max(-1, v.dot(d0))), lim = 17 * GR;
      if (Math.acos(c) > lim) { const o = v.clone().addScaledVector(d0, -c).normalize(); v.copy(d0).multiplyScalar(Math.cos(lim)).addScaledVector(o, Math.sin(lim)); }
      const q = p.clone().addScaledVector(v, L); this.W[i] = q.clone().sub(this.P[i]).divideScalar(dt); this.P[i] = q; const R = new THREE.Quaternion().setFromUnitVectors(d0, v), F2 = R.multiply(F); this.b[i].quaternion.copy(F).invert().multiply(F2); F.copy(F2); p.copy(q);
    }
  }
}

// ---------------------------------------------------------------- Zack
export async function creaZack(url, qualita = 1) {
  const buf = await (await fetch(url)).arrayBuffer(), nh = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, nh))), arr = ([o, n, t]) => new TIPI[t](buf, 4 + nh + o, n);
  const g = new THREE.Group(), ossa = {}, info = {}, lista = []; g.rotation.x = -Math.PI / 2;          // z in alto -> y in alto
  for (const o of H.ossa) { info[o.nome] = o; const b = new THREE.Bone(); b.name = o.nome; ossa[o.nome] = b; lista.push(b); const pa = o.nome === 'piuma0' ? 'presa_testa' : o.padre; b.userData.riposo = V(...o.testa).sub(pa ? V(...(info[pa] || H.ossa.find((q) => q.nome === pa)).testa) : V()); b.position.copy(b.userData.riposo); }
  for (const o of H.ossa) { if (o.nome === 'piuma0') { g.add(ossa.piuma0); ossa.piuma0.position.copy(V(...o.testa)); continue; } (o.padre ? ossa[o.padre] : g).add(ossa[o.nome]); }          // la piuma è libera: sta in testa, in mano o in volo fra le due
  g.updateMatrixWorld(true); const sk = new THREE.Skeleton(lista), pezzi = {};
  const std = (o) => new THREE.MeshPhysicalMaterial({ vertexColors: true, ...o });
  const alza = { value: new THREE.Vector2() }, mPelo = pelo(new THREE.MeshStandardMaterial({ roughness: 1 }), .0030, 1, 1, alza), mPalp = pelo(new THREE.MeshStandardMaterial({ roughness: 1 }), .0026, 1.9, .12);
  const M = { Becco: conOmbra(std({ roughness: .44, clearcoat: .12, clearcoatRoughness: .35 })), ZampaL: conOmbra(std({ roughness: .42, clearcoat: .15, clearcoatRoughness: .3 })), ZampaR: conOmbra(std({ roughness: .46, clearcoat: .12, clearcoatRoughness: .35 })), Piuma: conOmbra(std({ roughness: .46, metalness: 0, side: THREE.DoubleSide, sheen: .5, sheenRoughness: .4, sheenColor: 0xc4a35a })), Zack: mPelo };
  for (const n in H.pezzi) {
    const p = H.pezzi[n], ge = new THREE.BufferGeometry(), c = arr(p.col), m = p.punti, col = new Float32Array(m * 3), om = new Float32Array(m); for (let i = 0; i < m; i++) { for (let k = 0; k < 3; k++) col[i * 3 + k] = (c[i * 4 + k] / 255) ** 2 * (n === 'Piuma' ? 1.22 : 1); om[i] = c[i * 4 + 3] / 255; }
    ge.setAttribute('position', new THREE.BufferAttribute(arr(p.pos), 3)); const nn = arr(p.nor), nf = new Float32Array(m * 3); for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) nf[i * 3 + k] = nn[i * 4 + k] / 127; ge.setAttribute('normal', new THREE.BufferAttribute(nf, 3));
    ge.setAttribute('color', new THREE.BufferAttribute(col, 3)); ge.setAttribute('ombra', new THREE.BufferAttribute(om, 1)); ge.setAttribute('skinIndex', new THREE.BufferAttribute(arr(p.osso), 4)); ge.setAttribute('skinWeight', new THREE.BufferAttribute(arr(p.peso), 4, true)); ge.setIndex(new THREE.BufferAttribute(arr(p.tri), 1));
    if (n === 'Zack') { ge.setAttribute('ombra2', new THREE.BufferAttribute(arr(p.ombra2), 1, true)); ge.setAttribute('verso', new THREE.BufferAttribute(arr(p.verso), 4, true)); ge.setAttribute('peloA', new THREE.BufferAttribute(arr(p.pelo), 2, true)); ge.morphTargetsRelative = true;
      ge.morphAttributes.position = Object.entries(p.forme).map(([nome, r]) => { const a = new THREE.BufferAttribute(Float32Array.from(arr(r), (x) => x / 32767 * .25), 3); a.name = nome; return a; });
      ge.morphAttributes.normal = Object.keys(p.forme).map((nome) => new THREE.BufferAttribute(p.formeN?.[nome] ? Float32Array.from(arr(p.formeN[nome]), (x) => x / 127 * 2) : new Float32Array(m * 3), 3)); }
    const me = new THREE.SkinnedMesh(n === 'Zack' ? strati(ge, qualita < 1 ? 11 : 18) : ge, M[n]); if (n === 'Zack') { me.forme = {}; Object.keys(p.forme).forEach((k, i) => { me.forme[k] = i; }); me.updateMorphTargets(); me.morphTargetInfluences = Object.keys(p.forme).map(() => 0); }
    g.add(me); me.updateMatrixWorld(true); me.bind(sk, me.matrixWorld); me.frustumCulled = false; pezzi[n] = me;
  }
  const O = H.occhio, lid = {}, geoO = new THREE.SphereGeometry(O.raggio, 64, 48);
  for (const [n, sx] of [['L', 1], ['R', -1]]) { const oc = new THREE.Mesh(geoO, matOcchio(sx)); oc.rotation.z = sx * 20 * GR; ossa['occhio.' + n].add(oc);          // a riposo l'iride guarda in fuori di 20°, come nello sheet
    for (const [k, su] of [['su', true], ['giu', false]]) { const p = new Palpebra(O.palpebra, su, mPalp); p.mesh.position.copy(V(sx * O.centro[0], -O.centro[1], O.centro[2]).sub(V(...info.cranio.testa))); ossa.cranio.add(p.mesh); lid[k + n] = p; } }
  const piuma = new Piuma(ossa, info), rot = (n, gira = 0, china = 0, piega = 0) => ossa[n].quaternion.setFromEuler(new THREE.Euler(china * GR, piega * GR, gira * GR, 'ZXY'));
  const gambe = ['L', 'R'].map((n) => ({ g: ossa['gamba.' + n], p: ossa['piede.' + n], r: V(...info['piede.' + n].testa).sub(V(...info['gamba.' + n].testa)) }));
  // ---- piuma: dov'è (0 = in testa, 1 = in mano) e dove punta quando è in mano
  const base = (y, n) => { y = y.clone().normalize(); n = n.clone().addScaledVector(y, -n.dot(y)).normalize(); return new THREE.Matrix4().makeBasis(y, n, y.clone().cross(n)); };
  const A = base(V(...info.presa_testa.coda).sub(V(...info.presa_testa.testa)), piuma.n).transpose(), inG = (v) => V(v.x, -v.z, v.y);          // dal mondo agli assi del modello
  // lo stelo che spunta sotto il pugno: si vede solo quando la piuma è in mano, il tratto nasce dalla sua punta
  const dS = V(...info.presa_testa.coda).sub(V(...info.presa_testa.testa)).normalize(), stelo = new THREE.Mesh(new THREE.CylinderGeometry(.0058, .0012, .072, 12), new THREE.MeshPhysicalMaterial({ color: 0xb08d45, roughness: .42, sheen: .4, sheenColor: 0xc4a35a })); stelo.quaternion.setFromUnitVectors(V(0, 1, 0), dS); stelo.position.copy(dS).multiplyScalar(-.031); ossa.piuma0.add(stelo); stelo.visible = false;
  const mano = { dove: 0, stelo: V(-.3, 1, -.05) };
  function mettiPiuma() {          // in volo fra testa e mano fa un arco e un giro su se stessa
    const t = mano.dove, p = V(), q = new THREE.Quaternion(), s = V(); ossa.presa_testa.matrixWorld.decompose(p, q, s); const inv = g.matrixWorld.clone().invert(), gq = g.quaternion.clone().invert(); p.applyMatrix4(inv); q.premultiply(gq);
    if (t > 0) { const pm = ossa['presa_mano.R'].getWorldPosition(V()).applyMatrix4(inv), qm = new THREE.Quaternion().setFromRotationMatrix(base(inG(mano.stelo), V(-.12, -1, .12)).multiply(A)); p.lerp(pm, t); p.z += (mano.arco ?? .13) * Math.sin(Math.PI * mano.dove); p.y -= .10 * Math.sin(Math.PI * mano.dove); q.slerp(qm, t); if (mano.gira && t < 1) q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), mano.gira * 2 * Math.PI * t)); }
    stelo.visible = t > .5; ossa.piuma0.position.copy(p); ossa.piuma0.quaternion.copy(q); ossa.piuma0.scale.setScalar(1 + .18 * t); ossa.piuma0.updateMatrixWorld(true);
  }
  // ---- braccio destro che raggiunge un punto (la stessa mano_a di regia.py): si allunga un po', il gomito resta in fuori
  const CAT = { R: ['braccio.R', 'avambraccio.R', 'mano.R'], L: ['braccio.L', 'avambraccio.L', 'mano.L'] }, rp = (n) => ossa[n].userData.riposo;
  function braccioA(Pw, w, pugno, l = 'R', asse = mano.stelo) {
    const catena = CAT[l];
    for (const n of catena) ossa[n].position.copy(rp(n)); if (w < .002) return 0; const pe = ossa.petto; pe.updateWorldMatrix(true, false); const qi = pe.getWorldQuaternion(new THREE.Quaternion()).invert(), s = asse.clone().normalize().applyQuaternion(qi), P = pe.worldToLocal(Pw.clone()), S = rp('braccio.' + l), u1 = rp('avambraccio.' + l), u2 = rp('mano.' + l), u3 = rp('presa_mano.' + l), L1 = u1.length(), L2 = u2.clone().add(u3).length(), ga = 30 * GR, r1 = u1.clone().normalize(), r2 = u2.clone().add(u3).normalize(), T = P.clone(); let k, Q;
    for (let giro = 0; giro < 3; giro++) {
      const D = T.clone().sub(S), lp = Math.sqrt(L1 * L1 + L2 * L2 + 2 * L1 * L2 * Math.cos(ga)), dist = Math.min(lp * ALLUNGA, Math.max(.05, D.length())), d = D.divideScalar(D.length() || 1); if (T.distanceTo(S) > dist) T.copy(S).addScaledVector(d, dist); k = dist / lp; const a = Math.asin(Math.min(1, L2 * Math.sin(ga) * k / dist)), po = V(l === 'R' ? -.6 : .6, .25, -1).applyQuaternion(new THREE.Quaternion()); po.addScaledVector(d, -po.dot(d)).normalize();
      const d1 = d.clone().multiplyScalar(Math.cos(a)).addScaledVector(po, Math.sin(a)).normalize(), G = S.clone().addScaledVector(d1, L1 * k), d2 = T.clone().sub(G).normalize();
      Q = [[r1, d1, .30], [r2, d2, .75], [r2, d2, 1]].map(([r, dr, quanto]) => { const q = new THREE.Quaternion().setFromUnitVectors(r, dr), v = V(0, -1, 0).applyQuaternion(q), u = s.clone(); v.addScaledVector(dr, -v.dot(dr)); u.addScaledVector(dr, -u.dot(dr)); if (v.length() > 1e-3 && u.length() > 1e-3) { v.normalize(); u.normalize(); q.premultiply(new THREE.Quaternion().setFromAxisAngle(dr, Math.atan2(v.clone().cross(u).dot(dr), v.dot(u)) * quanto)); } return q; });
      const f = S.clone().add(u1.clone().multiplyScalar(k).applyQuaternion(Q[0])).add(u2.clone().multiplyScalar(k).applyQuaternion(Q[1])).add(u3.clone().applyQuaternion(Q[2])); if (k < ALLUNGA - .001) T.add(P).sub(f);
    }
    const loc = [Q[0], Q[0].clone().invert().multiply(Q[1]), Q[1].clone().invert().multiply(Q[2])], e = ss(0, 1, w); catena.forEach((n, i) => { ossa[n].quaternion.slerp(loc[i], e); }); const kk = 1 + (k - 1) * e; ossa['avambraccio.' + l].position.multiplyScalar(kk); ossa['mano.' + l].position.multiplyScalar(kk);
    const z = pezzi.Zack, m = z.morphTargetInfluences, f = z.forme, an = Math.acos(Math.min(1, r1.dot(r1.clone().applyQuaternion(ossa['braccio.' + l].quaternion)))) / GR; m[f['Tondo.' + l]] = Math.max(m[f['Tondo.' + l]], e); m[f['Pugno.' + l]] = pugno * e; m[f['Spalla.' + l]] = Math.max(m[f['Spalla.' + l]], ss(14, 48, an)); return k;
  }
  // fin dove arriva la mano, dalla spalla, e dov'è la spalla
  const portata = (rp('avambraccio.R').length() ** 2 + rp('mano.R').clone().add(rp('presa_mano.R')).length() ** 2 + 2 * rp('avambraccio.R').length() * rp('mano.R').clone().add(rp('presa_mano.R')).length() * Math.cos(30 * GR)) ** .5 * ALLUNGA;
  return {
    portata, spalla: () => ossa['braccio.R'].getWorldPosition(V()),
    g, ossa, info, pezzi, piuma, mano, braccioA,
    rot, sposta(n, x = 0, y = 0, z = 0) { ossa[n].position.copy(ossa[n].userData.riposo).add(V(x, y, z)); },
    schiaccia(n, s) { ossa[n].scale.set(1 / Math.sqrt(1 - s), 1 / Math.sqrt(1 - s), 1 - s); },
    forma(n, v) { const z = pezzi.Zack; z.morphTargetInfluences[z.forme[n]] = v; },
    palpebre(v, chL = 0, chR = chL) { for (const [n, chiusa] of [['L', chL], ['R', chR]]) { const a = v + (2.4 - v) * chiusa, b = Math.max(.15 * chiusa, .35 * Math.max(0, v) * (1 - chiusa)); lid['su' + n].quota(a > 0 ? .0225 - .0425 * a : .0225 - .085 * a); lid['giu' + n].quota(-.09 + .0685 * b); } },
    guarda(P, yaw = 0, rotTesta = 0) {          // P = punto nel mondo. Gli occhi fanno il 65% della strada, il resto lo fa la testa
      ossa.testa.updateWorldMatrix(true, false); const q = ossa.testa.worldToLocal(P.clone()).add(V(...info.testa.testa));
      const giro = yaw + rotTesta;
      for (const [n, sx] of [['L', 1], ['R', -1]]) { const d = q.clone().sub(V(sx * O.centro[0], -O.centro[1], O.centro[2])), z = Math.atan2(d.x + sx * .125, -d.y) * .65 / GR, x = -Math.atan2(d.z, Math.hypot(d.x, d.y)) * .65 / GR; let a = n === 'L' ? Math.min(28, Math.max(-11, z)) : Math.min(11, Math.max(-28, z)); if (giro * sx < 0 && Math.abs(giro) < 100) a = giro > 0 ? Math.min(a, 62 - giro) : Math.max(a, -62 - giro); rot('occhio.' + n, a, Math.min(17, Math.max(-7, x))); }
    },
    finisci(dt) {          // dopo aver messo le pose: gambe che raggiungono i piedi, piuma
      g.updateMatrixWorld(true); for (const l of gambe) { const d = ossa.corpo.worldToLocal(l.p.getWorldPosition(V())).sub(l.g.position); l.g.quaternion.setFromUnitVectors(l.r.clone().normalize(), d.clone().normalize()); l.g.scale.set(1, 1, d.length() / l.r.length()); }
      { const z = pezzi.Zack, m = z.morphTargetInfluences, f = z.forme; alza.value.set(Math.min(1, Math.max(0, m[f['Spalla.L']])), Math.min(1, Math.max(0, m[f['Spalla.R']]))); }
      mettiPiuma();
      const n = Math.min(12, Math.max(1, Math.ceil(dt * 300))); if (mano.dove > 0 && mano.dove < 1) { piuma.P = null; piuma.b.forEach((b) => b.quaternion.identity()); } else for (let i = 0; i < n; i++) piuma.passo(Math.min(dt, .04) / n);
    },
    luce(cam, ch, cd, cs) { const m = cam.matrixWorldInverse; for (const [k, v] of [['uChiave', ch], ['uControD', cd], ['uControS', cs]]) luci[k].value.copy(v).transformDirection(m); },
  };
}
