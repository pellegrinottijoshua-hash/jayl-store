// capo.js — un capo solo, appeso, per la scheda prodotto (ZackProductPage.jsx). Stesso tessuto e stessi occhi del negozio 3D.
// appendi(contenitore, tela, 'hoodie') → { taglia(t), lato('front' | 'back'), butta() }
import * as THREE from 'three';
import { OCCHI, TAGLIE, VERT, FRAG } from './negozio.js';
const st = (x, a, b) => Math.min(b, Math.max(a, x)), PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
export function appendi(dove, tela, n) {
  const O = OCCHI[n], stop = new AbortController(), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const R = new THREE.WebGLRenderer({ canvas: tela, alpha: true, antialias: true }), scena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .1, 30); R.setClearColor(0, 0);
  const T = new THREE.TextureLoader(), vecchie = [], tx = (k, c) => { const t = T.load(`/zack/vivo/capi/${k}.webp`, () => { sporco = 3; }); if (c) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; vecchie.push(t); return t; };
  let sporco = 3, W = 1, H = 1, id = 0, prima = 0, vede = true;
  const l = new THREE.DirectionalLight(0xfffaf4, 2.6); l.position.set(-1.7, 2.3, 2.5); scena.add(l, new THREE.HemisphereLight(0xfffaf5, 0xf2dcc4, 1.75));
  const U = { uF: { value: tx(n + '-forma') }, uT: { value: 0 }, uV: { value: 0 }, uW: { value: 0 }, uP: { value: new THREE.Vector4(...O.p) }, uA: { value: new THREE.Vector4(...O.a) }, uB: { value: new THREE.Vector4(...O.b) }, uO: { value: new THREE.Vector2() }, uL: { value: 0 }, uR: { value: O.r }, uG: { value: O.g }, uK: { value: O.w / O.h } };
  const davanti = tx(n + '-davanti', true), dietro = tx(n + '-dietro', true), geo = new THREE.PlaneGeometry(1, 1, 80, 96), G = new THREE.Group(), stoffa = new THREE.Group(), pelle = {}, altre = {};
  for (const z of [1, -1]) { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...U, uZ: { value: z }, uM: { value: z > 0 ? davanti : dietro } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, transparent: true })); m.renderOrder = z; m.frustumCulled = false; stoffa.add(m); pelle[z] = m.material; }
  stoffa.scale.x = O.w / O.h; stoffa.position.y = -.5 - (n === 'hoodie' ? .062 : .078);
  const oro = new THREE.MeshStandardMaterial({ color: 0xc4a35a, roughness: .34, metalness: .25 }), filo = (P, r) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => V(...p, 0))), 40, r, 10), oro);
  const spalle = filo([[-.20, -.165], [-.10, -.115], [0, -.085], [.10, -.115], [.20, -.165]], .011); if (n === 'hoodie') spalle.scale.x = .7;
  G.add(stoffa, filo([[-.03, .012], [-.026, .034], [0, .046], [.028, .032], [.030, .006], [.008, -.022], [0, -.05], [0, -.085]], .0065), spalle); scena.add(G);
  const c = { ang: 0, va: calmo ? 0 : 2.4, yaw: calmo ? 0 : -1.2, vy: 0, verso: 0, k: 1, vk: 0, k0: 1, ox: 0, oy: 0, lid: 0, bl: 1.6, spalanca: 0, tw: 0 }; let P = null, giu = null, T0 = 0, senza = false;
  const misura = () => { W = dove.clientWidth || 1; H = dove.clientHeight || 1; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(W, H, false); cam.aspect = W / H; const alto = Math.max(1.27, 1.12 * W / H > 1.27 ? 0 : 1.12 * H / W); cam.position.set(0, -.555, alto / 2 / Math.tan(PI / 18)); cam.updateProjectionMatrix(); sporco = 3; };
  const RO = new ResizeObserver(misura); RO.observe(dove); misura();
  const IO = new IntersectionObserver(([e]) => { vede = e.isIntersecting; if (vede) gira(); }); IO.observe(dove);
  const su = (q, f, d = dove) => d.addEventListener(q, f, { signal: stop.signal });
  su('pointermove', (e) => { const r = tela.getBoundingClientRect(); P = { x: st((e.clientX - r.left - r.width / 2) / (r.height * .45), -1, 1), y: st(-(e.clientY - r.top - r.height * .33) / (r.height * .45), -1, 1), t: T0 }; if (giu) { const d = e.clientX - giu.x; giu.x = e.clientX; giu.d += Math.abs(d); c.yaw += d * .011; c.vy = d * .011 * 45; c.va += st(d * .02, -.4, .4); c.mano = T0; } }, window);
  su('pointerdown', (e) => { if (e.button) return; giu = { x: e.clientX, d: 0 }; c.vy = 0; dove.setPointerCapture?.(e.pointerId); });
  const molla = (e) => { const g = giu; giu = null; if (g && e.type === 'pointerup' && g.d < 7) { c.spalanca = .7; if (!calmo) c.vy += 9 * (c.segno = -(c.segno || 1)); } }; su('pointerup', molla); su('pointercancel', molla);
  function vive(dt) {
    T0 += dt; U.uT.value = calmo ? 0 : T0; c.vk += ((c.k0 - c.k) * 170 - c.vk * 13) * dt; c.k += c.vk * dt; c.va += (-c.ang * 42 - c.va * 2.6) * dt; c.ang = st(c.ang + c.va * dt, -.42, .42);
    const vivo = P && T0 - P.t < 3.5;
    if (!giu) { const f = c.verso + Math.round((c.yaw - c.verso) / (2 * PI)) * 2 * PI, k = T0 - (c.mano ?? -9) < .9 && Math.abs(c.vy) > .4 ? 0 : 1; c.vy += (k * (f + (calmo ? 0 : .06 * Math.sin(T0 * .9)) + (vivo ? P.x * .14 : 0) - c.yaw) * 26 - c.vy * (k ? 4.2 : 1.1)) * dt; c.yaw += c.vy * dt; }
    c.tw += (st(-c.vy * .16, -.7, .7) - c.tw) * Math.min(1, dt * 7); U.uW.value = c.tw; U.uV.value = -c.ang * .8; G.rotation.set(0, c.yaw, c.ang); G.scale.setScalar(c.k);
    const dx = vivo ? P.x : calmo ? 0 : .35 * Math.sin(T0 * .7), dy = vivo ? P.y : 0; c.ox += (dx - c.ox) * Math.min(1, dt * 9); c.oy += (dy - c.oy) * Math.min(1, dt * 9); U.uO.value.set(c.ox * .030, -.004 + c.oy * .011 - (c.oy > 0 ? 0 : .004));
    c.bl -= dt; c.spalanca = Math.max(0, c.spalanca - dt); if (c.bl < -.16) c.bl = 2.2 + Math.random() * 4.5; U.uL.value = senza ? 0 : Math.max(c.bl < 0 && !calmo ? Math.sin(-c.bl / .16 * PI) : 0, 0);
  }
  const passo = (t) => { id = 0; if (!vede || document.hidden) return; const dt = Math.min(.05, (t - prima) / 1000 || .016); prima = t; for (let i = 0, k = Math.ceil(dt / .017); i < k; i++) vive(dt / k); R.render(scena, cam); sporco--; id = requestAnimationFrame(passo); };
  const gira = () => { if (!id && !stop.signal.aborted) id = requestAnimationFrame(passo); }; su('visibilitychange', gira, document); gira();
  return {
    taglia(t) { const k = TAGLIE[t] || 1; if (k === c.k0) return; c.vk += k > c.k0 ? 2.4 : -2.4; c.va += .8; c.spalanca = .5; c.k0 = k; },
    // stampa dietro: davanti resta liscia, e il capo si gira a farla vedere. Gli occhi stampati dietro non si muovono: quelli davanti non ci sono
    lato(l) { if (n !== 'hoodie') return; const d = senza = l === 'back', q = (z, k, prima) => { pelle[z].uniforms.uM.value = d ? (altre[k] ||= tx(k, true)) : prima; }; q(1, 'hoodie-davanti-liscia', davanti); q(-1, 'hoodie-dietro-stampa', dietro); U.uR.value = d ? 0 : O.r; c.verso = d ? PI : 0; },
    prova(s) { for (let i = 0; i < s * 60; i++) vive(1 / 60); R.render(scena, cam); },
    butta() { stop.abort(); RO.disconnect(); IO.disconnect(); cancelAnimationFrame(id); scena.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); vecchie.forEach((t) => t.dispose()); R.dispose(); },
  };
}
