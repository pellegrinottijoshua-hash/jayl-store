// capo.js — un capo solo, appeso, per la scheda prodotto (ZackProductPage.jsx). Stessa stoffa e stessi occhi del negozio (maglia3d.js).
// appendi(contenitore, tela, await forma('hoodie')) → { taglia(t), lato('front' | 'back'), butta() }
import * as THREE from 'three';
import { Capo3D, TAGLIE } from './maglia3d.js';
export { forma } from './maglia3d.js';
const st = (x, a, b) => Math.min(b, Math.max(a, x)), PI = Math.PI;
export function appendi(dove, tela, F) {
  const n = F.n, stop = new AbortController(), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const R = new THREE.WebGLRenderer({ canvas: tela, alpha: true, antialias: true }), scena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .1, 30); R.setClearColor(0, 0);
  const l = new THREE.DirectionalLight(0xfffaf4, 2.6); l.position.set(-1.7, 2.3, 2.5); scena.add(l, new THREE.HemisphereLight(0xfffaf5, 0xf2dcc4, 1.75));
  const oro = new THREE.MeshStandardMaterial({ color: 0xc4a35a, roughness: .34, metalness: .25 }), capo = new Capo3D(R, F, oro), G = new THREE.Group(); G.add(capo.g); scena.add(G);
  const su_ = n === 'hoodie' ? .28 : .08, sotto = 1.12, centro = (su_ - sotto) / 2; let W = 1, H = 1, id = 0, prima = 0, vede = true;          // quanto spazio serve sopra e sotto il gancio
  const c = { ang: 0, va: calmo ? 0 : 2.0, yaw: calmo ? 0 : -1.2, vy: 0, verso: 0, k: 1, vk: 0, k0: 1, ox: 0, oy: 0, bl: 1.6, spalanca: 0 }; let P = null, giu = null, T0 = 0;
  const misura = () => { W = dove.clientWidth || 1; H = dove.clientHeight || 1; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(W, H, false); cam.aspect = W / H; const alto = Math.max((su_ + sotto) * 1.04, 1.16 * H / W); cam.position.set(0, centro, alto / 2 / Math.tan(PI / 18)); cam.updateProjectionMatrix(); };
  const RO = new ResizeObserver(misura); RO.observe(dove); misura();
  const IO = new IntersectionObserver(([e]) => { vede = e.isIntersecting; if (vede) gira(); }); IO.observe(dove);
  const su = (q, f, d = dove) => d.addEventListener(q, f, { signal: stop.signal });
  su('pointermove', (e) => { const r = tela.getBoundingClientRect(); P = { x: st((e.clientX - r.left - r.width / 2) / (r.height * .45), -1, 1), y: st(-(e.clientY - r.top - r.height * .36) / (r.height * .45), -1, 1), t: T0 }; if (giu) { const d = e.clientX - giu.x; giu.x = e.clientX; giu.d += Math.abs(d); c.yaw += d * .011; c.vy = d * .011 * 45; c.va += st(d * .02, -.4, .4); c.mano = T0; } }, window);
  su('pointerdown', (e) => { if (e.button) return; giu = { x: e.clientX, d: 0 }; c.vy = 0; dove.setPointerCapture?.(e.pointerId); });
  const molla = (e) => { const g = giu; giu = null; if (g && e.type === 'pointerup' && g.d < 7) { c.spalanca = .7; if (!calmo) c.vy += 9 * (c.segno = -(c.segno || 1)); } }; su('pointerup', molla); su('pointercancel', molla);
  function vive(dt) {
    T0 += dt; c.vk += ((c.k0 - c.k) * 170 - c.vk * 13) * dt; c.k += c.vk * dt; c.va += (-c.ang * 42 - c.va * 2.6) * dt; c.ang = st(c.ang + c.va * dt, -.36, .36); const vivo = P && T0 - P.t < 3.5;
    if (!giu) { const f = c.verso + Math.round((c.yaw - c.verso) / (2 * PI)) * 2 * PI, k = T0 - (c.mano ?? -9) < .9 && Math.abs(c.vy) > .4 ? 0 : 1; c.vy += (k * (f + (calmo ? 0 : .06 * Math.sin(T0 * .9)) + (vivo ? P.x * .14 : 0) - c.yaw) * 26 - c.vy * (k ? 4.2 : 1.1)) * dt; c.yaw += c.vy * dt; }
    G.rotation.set(0, c.yaw, c.ang); G.scale.setScalar(c.k); const dx = vivo ? P.x : calmo ? 0 : .35 * Math.sin(T0 * .7), dy = vivo ? P.y : 0; c.ox += (dx - c.ox) * Math.min(1, dt * 9); c.oy += (dy - c.oy) * Math.min(1, dt * 9);
    c.bl -= dt; c.spalanca = Math.max(0, c.spalanca - dt); if (c.bl < -.16) c.bl = 2.2 + Math.random() * 4.5; const dietro = Math.cos(c.verso) < 0 ? -1 : 1; capo.occhi(c.ox * dietro, c.oy, c.bl < 0 && !calmo ? Math.sin(-c.bl / .16 * PI) : 0); capo.vive(dt, 0, 0, 0, c.yaw, c.ang, .7, calmo ? 0 : 1);
  }
  const passo = (t) => { id = 0; if (!vede || document.hidden) return; const dt = Math.min(.05, (t - prima) / 1000 || .016); prima = t; for (let i = 0, k = Math.ceil(dt / .017); i < k; i++) vive(dt / k); R.render(scena, cam); id = requestAnimationFrame(passo); };
  const gira = () => { if (!id && !stop.signal.aborted) id = requestAnimationFrame(passo); }; su('visibilitychange', gira, document); gira();
  return {
    taglia(t) { const k = TAGLIE[t] || 1; if (k === c.k0) return; c.vk += k > c.k0 ? 2.4 : -2.4; c.va += .8; c.spalanca = .5; c.k0 = k; },
    // stampa dietro: davanti resta liscia, e il capo si gira a farla vedere
    lato(l) { if (n !== 'hoodie') return; const d = l === 'back'; capo.lato(!d); c.verso = d ? PI : 0; },
    prova(s, y) { for (let i = 0; i < s * 60; i++) vive(1 / 60); if (y !== undefined) { c.yaw = y; vive(1 / 60); } R.render(scena, cam); },
    butta() { stop.abort(); RO.disconnect(); IO.disconnect(); cancelAnimationFrame(id); capo.butta(); oro.dispose(); R.dispose(); },
  };
}
