// museo.js — le opere vere di Zack: quelle del museo e delle gag 3D, non rifatte in codice. La foto è gonfiata dalla sua sagoma (davanti e dietro), così pesa, gira e fa ombra come una cosa.
import * as THREE from 'three';
import { VERE } from './linee.js';
import { luci } from './frutti.js';
export { VERE };
export const NOMI = Object.keys(VERE);
// la linea d'oro che Zack traccia è il loro contorno
export const LINEE_VERE = Object.fromEntries(NOMI.map((n) => [n, VERE[n].l.map((a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i] / 100, a[i + 1] / 100]); return o; })]));
const FATTE = {}, CARICA = new THREE.TextureLoader();
// quanto è gonfio in ogni punto: la distanza dal bordo, arrotondata
function gonfia(img, V) {
  const N = 96, k = N / Math.max(V.W, V.H), w = Math.max(8, Math.round(V.W * k)), h = Math.max(8, Math.round(V.H * k)), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); const A = x.getImageData(0, 0, w, h).data, D = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) D[i] = A[i * 4 + 3] > 120 ? 99 : 0; const at = (i, j) => i < 0 || j < 0 || i >= w || j >= h ? 0 : D[j * w + i];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (D[j * w + i]) D[j * w + i] = Math.min(D[j * w + i], at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + 1.41, at(i + 1, j - 1) + 1.41);
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) if (D[j * w + i]) D[j * w + i] = Math.min(D[j * w + i], at(i + 1, j) + 1, at(i, j + 1) + 1, at(i + 1, j + 1) + 1.41, at(i - 1, j + 1) + 1.41);
  const R = Math.max(3, Math.min(V.d * N * .5, D.reduce((a, b) => Math.max(a, b), 0))), Z = D.map((d) => Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, Math.max(0, d - 1) / R)) ** 2)) * R * 2 / N);
  const piano = V.d < .08, pos = [], uv = [], ix = [], lato = Math.max(V.W, V.H) - 16; for (const s of [1, -1]) { const base = pos.length / 3; for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const u = i / w, v = j / h, m = (a, b) => a < 0 || b < 0 || a >= w || b >= h ? 0 : Z[b * w + a], z = piano ? V.d : Math.min(m(i - 1, j - 1), m(i, j - 1), m(i - 1, j), m(i, j))          /* sul contorno lo spessore è zero: davanti e dietro si toccano */; pos.push((u - .5) * V.W * 2 / lato, (.5 - v) * V.H * 2 / lato, z * s); uv.push(u, 1 - v); }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = base + j * (w + 1) + i, b = a + 1, d = a + w + 1, e = d + 1; if (s > 0) ix.push(a, d, b, b, d, e); else ix.push(a, b, d, b, e, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export function carica(n) { return FATTE[n] ||= CARICA.loadAsync(`/zack/vivo/opere/${n}.webp`).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return FATTE[n] = { t, g: gonfia(t.image, VERE[n]) }; }).catch(() => { FATTE[n] = null; return null; }); }
// la foto ha già la sua luce: si aggiunge solo quanto cambia girandola. dietro è la stessa foto, un filo più scura
function pelle(t, U) { const m = new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, alphaToCoverage: true, toneMapped: false }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAlto; varying vec3 vNo, vDa;').replace('#include <project_vertex>', '#include <project_vertex>\nvAlto = (modelMatrix * vec4(transformed, 1.)).y; vNo = normalize(mat3(modelMatrix) * normal); vDa = normalize(normal);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlto; varying vec3 vNo, vDa; uniform float taglio, acceso;').replace('#include <dithering_fragment>', 'if (vAlto > taglio) discard; vec3 L = normalize(vec3(-.5, .65, .6)); gl_FragColor.rgb *= clamp(1. + .55 * (dot(normalize(vNo), L) - dot(normalize(vec3(vDa.xy, abs(vDa.z))), L)), .45, 1.35); float caldo = max(exp(-(taglio - vAlto) / .018), acceso); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .84, .42), clamp(caldo, 0., 1.));\n#include <dithering_fragment>'); }; return m; }
// un gruppo subito, la cosa appena arriva la foto. In un quadrato da -1 a 1
export function vera(n, U = luci()) { const g = new THREE.Group(); g.userData.nome = n; const metti = (f) => { if (!f || g.userData.via) return; const m = new THREE.Mesh(f.g, pelle(f.t, U)); g.add(m); }; const f = carica(n); if (f?.then) f.then(metti); else metti(f); g.userData.butta = () => { g.userData.via = true; g.children.forEach((m) => m.material.dispose()); }; return g; }
