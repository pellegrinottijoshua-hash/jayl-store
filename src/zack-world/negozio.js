// negozio.js — tre capi appesi a un'asta d'oro. La stampa e' la faccia di Zack, quindi guardano: seguono il cursore, sbattono le palpebre, si girano se li trascini.
// Scegli la taglia e cambiano misura; «Take it» e li porta via la formica, dritti nella borsa. Le texture le fa motion-lab/zack-vivo/capi/occhi.py.
import * as THREE from 'three';
import { V } from './corpo.js';
const st = (x, a, b) => Math.min(b, Math.max(a, x)), PI = Math.PI, ss = (p, q, x) => { x = st((x - p) / (q - p), 0, 1); return x * x * (3 - 2 * x); };
// misure degli occhi stampati, in frazioni della foto: p pupilla, a e b i due angoli della palpebra, g il fondo dell'occhio
export const OCCHI = {
  tee: { w: 711, h: 860, r: .0165, p: [.4031, .7856, .5997, .7856], a: [.2869, .8, .5613, .7869], b: [.4415, .7869, .7159, .8], g: .7289 },
  crewneck: { w: 720, h: 834, r: .0168, p: [.4054, .7564, .6002, .7564], a: [.2903, .771, .5621, .7578], b: [.4434, .7578, .7153, .771], g: .6992 },
  hoodie: { w: 690, h: 860, r: .0155, p: [.4268, .735, .6167, .735], a: [.3145, .7488, .5796, .7363], b: [.4639, .7363, .729, .7488], g: .6806 },
};
export const TAGLIE = { S: .94, M: 1, L: 1.035, XL: 1.065, '2XL': 1.09, '3XL': 1.115, '4XL': 1.14, '5XL': 1.16 };
export const VERT = `uniform sampler2D uF; uniform float uT, uV, uW, uZ; varying vec2 u; varying vec3 vN;
float sp(vec2 q) { return texture2D(uF, q).g; }
void main() { u = uv; vec3 p = position; float g = .5 - p.y, k = sp(uv), e = .02; p.z = uZ * .085 * k + .02 * g * sin(uT * 1.7 + g * 5. + p.x * 3.); vec3 n = normalize(vec3((sp(uv - vec2(e, 0.)) - sp(uv + vec2(e, 0.))) * .9, (sp(uv - vec2(0., e)) - sp(uv + vec2(0., e))) * .9, 1.)); n.z *= uZ;
  p.x += uV * g * g * .5; float a = uW * g * g, c = cos(a), s = sin(a); p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
export const FRAG = `uniform sampler2D uM, uF; uniform vec4 uP, uA, uB; uniform vec2 uO; uniform float uL, uR, uG, uK, uZ; varying vec2 u; varying vec3 vN;
void main() { vec4 t = texture2D(uM, u); float al = clamp((t.a - .5) / max(fwidth(t.a), .02) + .5, 0., 1.); if (al < .02) discard; if (gl_FrontFacing != (uZ > 0.)) { gl_FragColor = vec4(vec3(.055), al); return; } vec3 c = t.rgb; float f = texture2D(uF, u).r;
  if (uZ > 0. && f > .002) { bool s = u.x < .51; vec2 a = s ? uA.xy : uA.zw, b = s ? uB.xy : uB.zw, p = (s ? uP.xy : uP.zw) + uO; vec3 stoffa = texture2D(uM, vec2(u.x, max(a.y, b.y) + .022)).rgb; float d = length((u - p) * vec2(uK, 1.)), q = mix(a.y, b.y, (u.x - a.x) / (b.x - a.x)), y = mix(q, uG - .004, uL); c = mix(c, stoffa, smoothstep(uR + .0016, uR - .0016, d) * step(.5, f)); c = mix(c, stoffa, uL < .01 ? 0. : smoothstep(y - .002, y + .002, u.y) * smoothstep(0., .25, f)); }
  vec3 n = normalize(vN); float l = dot(n, normalize(vec3(-.45, .55, .8))), k = clamp(.38 + .78 * l, .28, 1.5) + pow(max(0., n.x), 3.) * .35; gl_FragColor = vec4(c * k + vec3(.014, .012, .010) * (1. - abs(n.z)), al);
  #include <colorspace_fragment>
}`;
export class Negozio {
  constructor(o) {
    Object.assign(this, o); this.g = new THREE.Group(); this.scena.add(this.g); this.f = { v: null, c: null, fase: null }; this.sel = 0; this.pos = 0; this.vp = 0; this.T = 0; this.punto = null; this.dal = -9; this.capi = []; this.el = this.radice.querySelector('#negozio');
    const oro = new THREE.MeshStandardMaterial({ color: 0xc4a35a, roughness: .34, metalness: .25 }); this.asta = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1, 20), oro); this.asta.rotation.z = PI / 2; this.g.add(this.asta);
    const gancio = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-.03, .012, 0), V(-.026, .034, 0), V(0, .046, 0), V(.028, .032, 0), V(.030, .006, 0), V(.008, -.022, 0), V(0, -.05, 0), V(0, -.085, 0)]), 40, .0065, 10), spalle = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-.20, -.165, 0), V(-.10, -.115, 0), V(0, -.085, 0), V(.10, -.115, 0), V(.20, -.165, 0)]), 40, .011, 10), T = new THREE.TextureLoader(), tx = (n, c) => { const t = T.load(`/zack/vivo/capi/${n}.webp`); if (c) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    this.radice.querySelectorAll('.capo').forEach((a, i) => {
      const n = a.dataset.id.split('-').at(-1), O = OCCHI[n], F = tx(n + '-forma'), U = { uF: { value: F }, uT: { value: i * 2 }, uV: { value: 0 }, uW: { value: 0 }, uP: { value: new THREE.Vector4(...O.p) }, uA: { value: new THREE.Vector4(...O.a) }, uB: { value: new THREE.Vector4(...O.b) }, uO: { value: new THREE.Vector2() }, uL: { value: 0 }, uR: { value: O.r }, uG: { value: O.g }, uK: { value: O.w / O.h } }, geo = new THREE.PlaneGeometry(1, 1, 80, 96), G = new THREE.Group(), stoffa = new THREE.Group();
      for (const z of [1, -1]) { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...U, uZ: { value: z }, uM: { value: tx(n + (z > 0 ? '-davanti' : '-dietro'), true) } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, transparent: true })); m.renderOrder = z; m.frustumCulled = false; stoffa.add(m); }
      stoffa.scale.x = O.w / O.h; stoffa.position.y = -.5 - (n === 'hoodie' ? .062 : .078); G.add(stoffa); const ap = new THREE.Group(); ap.add(new THREE.Mesh(gancio, oro), new THREE.Mesh(spalle, oro)); if (n === 'hoodie') ap.children[1].scale.x = .7; G.add(ap); this.g.add(G);
      const c = { a, n, id: a.dataset.id, G, stoffa, ap, U, i, ang: 0, va: 0, yaw: 0, vy: 0, tw: 0, k: 1, vk: 0, taglia: 'M', ox: 0, oy: 0, lid: 0, bl: 1 + i * .9, arriva: 0, x: 0, y: 0, dentro: 0 }; this.capi.push(c);
      a.querySelectorAll('.taglie button').forEach((b) => b.addEventListener('click', () => { this.scegli(c); this.misura(c, b.dataset.t); }, { signal: this.segnale })); a.querySelector('.prendi').addEventListener('click', () => { this.scegli(c); this.prendi(c); }, { signal: this.segnale }); a.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { if (this.sel !== i) c.va += 1.6; this.scegli(c); } }, { signal: this.segnale }); this.misura(c, 'M', true);
    }); this.mostra();
  }
  misura(c, t, zitto) { c.taglia = t; c.a.querySelectorAll('.taglie button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === t)); if (!zitto) { c.vk += (TAGLIE[t] || 1) > c.k ? 2.6 : -2.6; c.va += .8; c.spalanca = .5; } }
  scegli(c) { if (this.sel === c.i) return; this.sel = c.i; this.mostra(); if (!this.stretto) this.servi(c); }
  mostra() { this.capi.forEach((c) => { const q = c.i === this.sel; c.a.classList.toggle('scelto', q); if (this.stretto) c.a.inert = !q; else c.a.inert = false; }); }
  pianta(t, W, stretto) { this.t = t; this.W = W; this.stretto = stretto; this.g.position.x = t.x; this.h = stretto ? Math.min(1.10, t.m * 1.5) : Math.min(1.16, t.m * .47); this.y = stretto ? 1.50 : 1.93; this.asta.scale.y = t.m * 2 + 3; this.asta.position.set(0, this.y, 0); this.mostra(); }
  posto(i) { return this.stretto ? (i - this.pos) * 1.18 : this.t.m * (-.12 + i * .405); }
  get visto() { return this.t?.vede; }
  // ---- le dita: P = punto a z 0, gia' tolto lo scostamento della sezione
  sotto(P) { return this.capi.find((c) => !c.via && Math.abs(P.x - c.x) < this.h * .42 && P.y < c.y && P.y > c.y - this.h * 1.06); }
  guarda(P) { this.v0 = this.punto ? P.x - this.punto.x : 0; this.punto = P; this.dal = this.T; if (!this.giu && !this.stretto) { const c = this.sotto(P); if (c) this.scegli(c); if (c) c.va += st(this.v0 * 9, -.5, .5); return !!c; } return !!this.sotto(P); }
  premi(e, P) { const c = this.sotto(P); if (!c) return false; this.giu = { c, x: e.clientX, x0: e.clientX, y0: e.clientY, t: this.T, p0: this.pos }; c.vy = 0; return true; }
  muovi(e) { const g = this.giu; if (!g) return; const d = e.clientX - g.x; g.x = e.clientX; if (this.stretto) { this.pos = st(this.pos - d / this.W * 1.1, -.35, this.capi.length - .65); this.vp = 0; for (const c of this.capi) c.vy += d * .05; } else { g.c.yaw += d * .011; g.c.vy = d * .011 * 45; g.c.va += st(d * .02, -.4, .4); g.c.mano = this.T; } }
  molla(e) { const g = this.giu; this.giu = null; if (!g) return; const d = g.x - g.x0, fermo = Math.hypot(d, e.clientY - g.y0) < 8; if (this.stretto) { if (fermo) { const c = g.c; if (c.i === this.sel) { c.spalanca = .7; c.vy += 7; } else this.scegli(c); } else this.scegli(this.capi[st(Math.round(g.p0 - Math.sign(d) * (Math.abs(d) > 30 ? 1 : 0)), 0, this.capi.length - 1)]); } else if (fermo) { g.c.spalanca = .7; g.c.vy += 9 * (g.c.lato = -(g.c.lato || 1)); } }
  tasto(e) { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return false; this.scegli(this.capi[st(this.sel + d, 0, this.capi.length - 1)]); this.capi[this.sel].va += 1.6 * d; return true; }
  // ---- la formica si mette sotto quello che guardi; se lo prendi, lo porta via lei
  async chiama(x) { const f = this.f, v = await this.ospiti.prepara('formica'); if (!this.visto) return null; if (!f.v) { this.ospiti.scena.add(v.c.G); Object.assign(v, { ospite: true, base: 0, gira: undefined, porta: false, fuoco: null, alto: 0, y: .3, x: this.t.x + this.t.m + .3, meta: null, dopo: null, punto: null }); v.yaw = -90; v.cambia('fermo'); f.v = v; v.campo = [-999, 999]; } v.gira = undefined; v.vai(this.t.x + x, .12, () => { v.fermo(); v.gira = 0; v.fuoco = V(this.t.x + x, 1.3, .1); }, true); return v; }
  async servi(c) { const f = this.f; if (this.calmo || f.c === c || f.fase) return; f.c = c; await this.chiama(c.x); }
  async prendi(c) { const f = this.f; if (this.calmo) return this.aggiungi(c.id, c.taglia); if (f.fase) return; f.fase = 'viene'; f.c = c; c.spalanca = 1.2; const v = await this.chiama(c.x); if (!v) { f.fase = null; this.aggiungi(c.id, c.taglia); return; } if (Math.abs(v.x - this.t.x - c.x) > .9) v.x = this.t.x + c.x + .9 * Math.sign(v.x - this.t.x - c.x); f.t = 0; this.vita.fuoco = V(this.t.x + c.x, .6, .2); this.vita.prossima = 3; }
  porta(dt) { const f = this.f, v = f.v; if (!v) return; const c = f.c; f.t += dt;
    if (f.fase === 'viene' && (v.stato !== 'cammina' || f.t > 1.2)) { f.fase = 'cade'; f.t = 0; c.via = true; c.ap.visible = false; c.cy = c.y; c.cv = .7; v.meta = null; v.gira = undefined; v.fuoco = null; v.x = this.t.x + c.x; v.porta = true; v.cambia('fermo'); }
    if (f.fase === 'cade') { c.cv -= 9 * dt; c.cy += c.cv * dt; c.G.position.y = c.cy; c.G.rotation.x = -Math.min(1.25, f.t * 3.4); c.yaw *= 1 - Math.min(1, dt * 6); c.G.rotation.y = c.yaw; if (c.cy < .62) { f.fase = 'porta'; f.t = 0; v.vai(this.t.x + this.t.m + 1.6, .12, null, true); } }
    else if (f.fase === 'porta') { const m = this.mani(v); c.G.position.set(m.x - this.t.x, m.y + .05, m.z - .5 * this.h * .94 + .06); c.G.rotation.x = -1.32; c.G.rotation.z *= .9; if (f.t > .9 && !f.dato) { f.dato = true; this.aggiungi(c.id, c.taglia); } if (f.t > 3.2 || v.x - this.t.x > this.t.m + 1) { this.congeda(); c.via = false; c.ap.visible = true; c.arriva = 1; c.va = 3; c.G.rotation.set(0, 0, 0); } }
    if (f.v) { v.cam.copy(this.cam.position); v.vive(dt); } }
  congeda() { const f = this.f, v = f.v; if (f.fase === 'porta' && !f.dato) this.aggiungi(f.c.id, f.c.taglia); if (v) { v.porta = false; v.cambia('fuori'); v.c.G.visible = false; } Object.assign(f, { v: null, c: null, fase: null, dato: false }); }
  lascia() { const c = this.f.c; if (c?.via) { c.via = false; c.ap.visible = true; c.G.rotation.set(0, 0, 0); } this.congeda(); this.giu = null; }
  vive(dt, fronte) {
    this.g.visible = this.visto; if (!this.visto) { if (this.f.v) this.lascia(); return; } this.T += dt; const h = this.h, vivo = this.T - this.dal < 3.5 && this.punto, zx = this.vita.x - this.t.x;
    if (this.stretto && !this.giu) { this.vp += ((this.sel - this.pos) * 60 - this.vp * 11) * dt; this.pos += this.vp * dt; }
    for (const c of this.capi) { const U = c.U, scelto = c.i === this.sel, k0 = (TAGLIE[c.taglia] || 1) * (scelto && !this.stretto ? 1.06 : 1); U.uT.value += dt; c.vk += ((k0 - c.k) * 170 - c.vk * 13) * dt; c.k += c.vk * dt; c.x = this.posto(c.i); c.y = this.y; c.arriva = Math.max(0, c.arriva - dt * 1.1); const da = ss(0, 1, c.arriva) * (this.t.m * 2.2 - c.x);
      if (!c.via) { c.va += (-c.ang * 42 - c.va * 2.6 + (c.arriva > 0 ? 3 : 0)) * dt; c.ang = st(c.ang + c.va * dt, -.42, .42); c.G.position.set(c.x + da, c.y, (c.avanti = (c.avanti || 0) + ((scelto && !this.stretto ? .16 : 0) - (c.avanti || 0)) * Math.min(1, dt * 7))); c.G.rotation.x = 0; c.G.rotation.z = c.ang;
        if (!(this.giu?.c === c && !this.stretto)) { const giro = Math.round(c.yaw / (2 * PI)) * 2 * PI, molla = this.T - (c.mano ?? -9) < .9 && Math.abs(c.vy) > .4 ? 0 : 1; c.vy += (molla * (giro + .07 * Math.sin(U.uT.value * .9 + c.i * 2) + (vivo && scelto ? st((this.punto.x - c.x) * .22, -.2, .2) : 0) - c.yaw) * 26 - c.vy * (molla ? 4.2 : 1.1)) * dt; c.yaw += c.vy * dt; } c.G.rotation.y = c.yaw; }
      c.tw += (st(-c.vy * .16, -.7, .7) - c.tw) * Math.min(1, dt * 7); U.uW.value = c.tw; U.uV.value = -c.ang * .8; c.G.scale.setScalar(h * c.k); if (c.via) c.G.scale.setScalar(h);
      // guardano: il cursore, oppure la formica, oppure Zack. E ogni tanto sbattono
      const chi = this.f.v && !(vivo && !this.f.fase) ? V(this.f.v.x - this.t.x, .2) : vivo ? this.punto : this.stretto ? null : V(zx, .75), ex = c.G.position.x, ey = c.y - h * .3, dx = chi ? st((chi.x - ex) / (h * .9), -1, 1) : .35 * Math.sin(this.T * .7), dy = chi ? st((chi.y - ey) / (h * .9), -1, 1) : 0; c.ox += (dx - c.ox) * Math.min(1, dt * 9); c.oy += (dy - c.oy) * Math.min(1, dt * 9); U.uO.value.set(c.ox * .030, -.004 + c.oy * .011 - (c.oy > 0 ? 0 : .004)); c.bl -= dt; c.spalanca = Math.max(0, (c.spalanca || 0) - dt); if (c.bl < -.16) c.bl = 2.2 + Math.random() * 4.5; const chiuso = c.bl < 0 ? Math.sin(-c.bl / .16 * PI) : 0, mezzo = scelto || this.stretto ? 0 : .22; c.lid += ((c.spalanca > 0 ? 0 : mezzo) - c.lid) * Math.min(1, dt * 8); U.uL.value = Math.max(c.lid, chiuso);
      const q = V(this.t.x + c.x, this.stretto ? .0 : c.y - h * 1.21, 0).project(this.cam); c.a.style.transform = `translate(-50%, 0) translate(${((q.x + 1) * this.W / 2).toFixed(1)}px, ${((1 - q.y) / 2 * this.t.S + 2).toFixed(1)}px)`; c.a.style.opacity = this.stretto ? st(1.5 - Math.abs(c.i - this.pos) * 3, 0, 1) : 1; }
    if (this.f.fase) this.porta(dt); else if (this.f.v) { this.f.v.cam.copy(this.cam.position); this.f.v.vive(dt); } if (!fronte) this.punto = null;
  }
}
