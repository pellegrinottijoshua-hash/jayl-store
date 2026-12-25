// frutti.js — cinque frutti modellati con Bob (frutti/frutti.pipe). Nascono dal tratto: la linea d'oro si riempie dal basso, poi il frutto ha un peso. Ognuno ha i suoi morsi veri.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), GR = Math.PI / 180;
export const SCALA = 1.25;
// stadi: quali pezzi si vedono dopo 0, 1, 2, 3 morsi · gira: come lo tiene davanti al becco · morso: dove sta il centro del frutto rispetto alla punta del becco [avanti, su] a ogni morso · mano: quanto sta sotto la presa
export const FRUTTI = {
  mela: { stadi: [['mela0_b', 'mela_n'], ['mela1_b', 'mela1_p', 'mela_n'], ['mela2_b', 'mela2_p', 'mela_n'], ['mela3_p', 'mela_n']], gira: -118, morso: [[.052, -.012], [.044, .012], [.040, -.004]], mano: .058 },
  pera: { stadi: [['pera0_b', 'pera_n'], ['pera1_b', 'pera1_p', 'pera_n'], ['pera2_b', 'pera2_p', 'pera_n'], ['pera3_p', 'pera_n']], gira: -118, morso: [[.050, -.052], [.046, .006], [.036, -.050]], mano: .066 },
  banana: { stadi: [['banana0_b', 'banana0_n', 'banana_n'], ['banana1_b', 'banana1_p', 'banana_n'], ['banana2_b', 'banana2_p', 'banana_n'], ['banana3_b', 'banana3_p', 'banana_n']], gira: 180, morso: [[.030, -.095], [.022, -.052], [.018, -.008]], mano: .078 },
  ciliegie: { stadi: [['ciliegie0_n', 'ciliegie0_nb', 'ciliegie_b'], ['ciliegie1_n', 'ciliegie_b'], ['ciliegie_b']], gira: 180, morso: [[.070, -.044], [.024, -.034]], mano: -.070 },
  anguria: { stadi: [['anguria0_n', 'anguria0_nb', 'anguria_nb', 'anguria_nc', 'anguria_nd', 'anguria_n', 'anguria_b', 'anguria0_p'], ['anguria1_n', 'anguria_nb', 'anguria_nc', 'anguria_nd', 'anguria_n', 'anguria_b', 'anguria1_p'], ['anguria_nb', 'anguria_nc', 'anguria_nd', 'anguria_n', 'anguria_b', 'anguria2_p'], ['anguria_n', 'anguria_b']], gira: 180, morso: [[.046, -.030], [.004, -.026], [-.030, -.026]], mano: .058 },
};
// ---------- le stesse forme, come linee da disegnare (1 = 10 cm del modello)
const liscia = (P, chiusa) => { const c = new THREE.CatmullRomCurve3(P.map(([x, y]) => V(x, y, 0)), !!chiusa, 'centripetal'); return c.getPoints(P.length * 8).map((p) => [p.x, p.y]); };
const giro = (p) => liscia([...p, ...p.slice().reverse().map(([x, y]) => [-x, y])], true), cerchio = (cx, cy, r, n = 40) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.sin(i / n * 2 * Math.PI), cy + r * Math.cos(i / n * 2 * Math.PI)]);
const piega = ([x, y]) => { const R = 1.5, t = y / R; return [R - (R - x) * Math.cos(t) - .22, (R - x) * Math.sin(t)]; }, mezzo = (r) => Array.from({ length: 31 }, (_, i) => [r * Math.cos(Math.PI * (1 + i / 30)), .36 + r * Math.sin(Math.PI * (1 + i / 30))]);
export const LINEE = {
  mela: [giro([[.06, .37], [.22, .48], [.42, .44], [.58, .24], [.61, .02], [.52, -.24], [.36, -.43], [.16, -.47]]), liscia([[.0, .36], [.01, .54], [.12, .78]])],
  pera: [giro([[.10, .69], [.24, .54], [.29, .36], [.40, .14], [.52, -.08], [.53, -.32], [.42, -.54], [.20, -.64]]), liscia([[0, .66], [.02, .82], [.13, 1.0]])],
  banana: [liscia([[-.06, 1.08], [.07, 1.08], [.10, .80], [.22, .54], [.255, .1], [.24, -.36], [.18, -.66], [.07, -.98], [-.07, -.98], [-.18, -.66], [-.24, -.36], [-.255, .1], [-.22, .54], [-.10, .80]], true).map(piega), liscia([[.0, .74], [.02, .3], [.02, -.3], [0, -.76]]).map(piega)],
  ciliegie: [cerchio(.30, -.30, .34), cerchio(-.34, -.40, .34), liscia([[.30, -.02], [.25, .28], [.0, .74], [-.17, .46], [-.33, -.08]])],
  anguria: [[...mezzo(.92), [-.92, .36]], mezzo(.78), [[-.27, .10], [-.25, .20]], [[.10, .07], [.10, .17]], [[.45, .15], [.42, .25]], [[-.10, -.23], [-.10, -.13]]],
};
let dati = null;
export const luci = () => ({ taglio: { value: 9 }, acceso: { value: 0 } });
export function mat(o, U) { const m = new THREE.MeshPhysicalMaterial(o); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAlto;').replace('#include <project_vertex>', '#include <project_vertex>\nvAlto = (modelMatrix * vec4(transformed, 1.)).y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlto; uniform float taglio, acceso;').replace('#include <dithering_fragment>', 'if (vAlto > taglio) discard; float caldo = max(exp(-(taglio - vAlto) / .018), acceso); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .84, .42), clamp(caldo, 0., 1.));\n#include <dithering_fragment>'); }; return m; }
export async function caricaFrutti() {
  if (dati) return dati; const buf = await (await fetch('/zack/vivo/frutti/frutti.bin')).arrayBuffer(), n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o0 = 4 + n, G = {};
  for (const k in H) { const [a, nv, b, c, ni] = H[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(buf, o0 + a, nv * 3), (x) => x / 32767 * .13), 3)); const N = new Int8Array(buf, o0 + b, nv * 4), nn = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) for (let j = 0; j < 3; j++) nn[i * 3 + j] = N[i * 4 + j] / 127; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o0 + c, ni), 1)); G[k] = g; } return dati = G;
}
export class Frutto {
  constructor(nome, scena) {
    const F = this.F = FRUTTI[nome]; this.nome = nome; this.U = luci(); this.scena = scena; this.g = new THREE.Group(); this.g.scale.setScalar(SCALA); const M = { b: mat({ color: 0xc4a35a, roughness: .38, clearcoat: .35, clearcoatRoughness: .3, side: THREE.DoubleSide }, this.U), p: mat({ color: 0xf5f0e8, roughness: .7 }, this.U), n: mat({ color: 0x141210, roughness: .34, clearcoat: .5, clearcoatRoughness: .25 }, this.U) }; this.M = M;
    this.pezzi = {}; for (const k of new Set(F.stadi.flat())) { const me = new THREE.Mesh(dati[k], M[k.split('_').pop()[0]]); this.pezzi[k] = me; this.g.add(me); } this.metti(0); this.v = V(); this.libero = false; this.t = 0; scena.add(this.g);
  }
  get morsi() { return this.F.stadi.length - 1; }
  metti(i) { this.stadio = i; const s = new Set(this.F.stadi[Math.min(i, this.F.stadi.length - 1)]); for (const k in this.pezzi) this.pezzi[k].visible = s.has(k); }
  lascia(v) { this.libero = true; this.t = 0; this.v.copy(v || V()); this.giro = 260; }
  // libero: cade, rimbalza una volta, poi torna polvere
  vive(dt, disegni) { if (!this.libero) return true; this.t += dt; const p = this.g.position; this.v.y -= 6.5 * dt; p.addScaledVector(this.v, dt); this.g.rotation.z += this.giro * GR * dt; const s = .036; if (p.y < s) { p.y = s; if (this.v.y < -.35) { this.v.y *= -.34; this.giro *= .4; } else { this.v.set(0, 0, 0); this.giro = 0; } this.v.x *= .6; this.v.z *= .6; } if (this.t > 1.7) { this.U.acceso.value = Math.min(1, (this.t - 1.7) / .22); if (this.t > 1.92) { for (let i = 0; i < 26; i++) disegni.granello(p.clone().add(V((Math.random() - .5) * .09, Math.random() * .06, (Math.random() - .5) * .06)), .8); this.via(); return false; } } return true; }
  via() { this.scena.remove(this.g); for (const k in this.M) this.M[k].dispose(); this.finito = true; }
}
