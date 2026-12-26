// ospiti.js — gli altri entrano nella pagina di Zack, uno alla volta, ognuno per il suo motivo. Zack guarda e non commenta.
// Regole: nessuno tocca la piuma di Zack (il gabbiano ci prova e basta); nessuno parla.
import * as THREE from 'three';
import { creaCorpo, V } from './corpo.js';
import { ATTORI } from './attori.js';
const caso = (a, b) => a + Math.random() * (b - a), CIBO = ['ciambella', 'pizza', 'gelato', 'caffe'];
export class Ospiti {
  constructor(R, vita, disegni, o = {}) {
    Object.assign(this, { R, vita, disegni, qualita: o.qualita || 1, calmo: o.calmo, cam: o.cam, prova: o.prova }); this.pronti = {}; this.chi = null; this.v = null; this.d = null; this.passi = []; this.attesa = o.prova ? 2 : 14; this.ultimo = null; this.mx = 1.7; this.attivo = true;
    // una scena loro, con le luci giuste per il loro pelo: si disegna sotto quella di Zack, con la stessa profondità
    const s = this.scena = new THREE.Scene(), l = (c, i, x, y, z) => { const q = new THREE.DirectionalLight(c, i); q.position.set(x, y, z); s.add(q); }; l(0xfff6ea, 2.2, -1.7, 2.3, 2.5); l(0xffb27a, 1.2, 1.35, 1.1, -2); l(0xffb880, .8, -1.5, .9, -1.9); l(0xfff4ea, .3, 2.4, 1, 2.6); s.add(new THREE.HemisphereLight(0xfff6ea, 0xe6c7a4, 1.55));
    this.om = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float a; void main(){ float d = length(u), s = .50 * exp(-pow(d / .30, 2.)) + .22 * exp(-pow(d / .60, 2.)); gl_FragColor = vec4(.36, .235, .135, s * smoothstep(1., .72, d) * a); }' })); this.om.rotation.x = -Math.PI / 2; this.om.visible = false; s.add(this.om);
  }
  get stretto() { return this.mx < 1.15; }
  async prepara(k) { if (!this.pronti[k]) this.pronti[k] = creaCorpo(k, this.R, this.qualita).then((c) => { const v = new ATTORI[k](c, { calmo: this.calmo }); v.ospite = true; v.base0 = v.base; this.scena.add(c.G); c.G.visible = false; return v; }); return this.pronti[k]; }
  // il disegno che Zack sta facendo o ha appena fatto, e che cos'è
  opera() { return this.disegni.lista.filter((d) => d.stato !== 'via').at(-1) || null; }
  scegli() {
    if (this.prenota) { const k = this.prenota; this.prenota = null; return k; } if (this.vita.op?.frutto) return null;          // il frutto è suo: nessuno si avvicina
    if (this.prova) return this.prova; const d = this.opera(), o = this.vita.op, nome = o && !o.dest ? this.vita.ultimi.at(-1) : null; let L; if (d) L = nome && CIBO.includes(nome) ? ['piccione', 'piccione', 'formica', 'gatto', 'falena'] : ['gatto', 'falena', 'formica', 'tartaruga']; else L = ['gabbiano', 'tartaruga', 'piccione', 'gatto', 'formica', 'falena']; if (this.stretto) L = L.filter((k) => ['piccione', 'formica', 'falena'].includes(k)); L = L.filter((k) => k !== this.ultimo); return L[Math.floor(Math.random() * L.length)];
  }
  async chiama(k) {
    this.chi = k; this.ultimo = k; const v = await this.prepara(k), mx = this.mx, z = this.vita; if (this.chi !== k) return; this.scena.add(v.c.G); v.base = 0; this.v = v; const l = this.lato = z.x > .1 ? -1 : 1, fuori = (y) => (mx + v.c.alto * .55 + .25) * (1 - Math.min(0, y) / 5), F = fuori(-.9); v.campo = [-mx, mx]; v.meta = v.dopo = v.poi = v.preda = v.meta3 = null; v.porta = v.zitto = false; v.x = l * F; v.y = 0; v.alto = 0; v.vel = 0; v.yaw = -90 * l; v.punto = null; v.cambia('fermo'); this.passi = this[k](v, l, F); if (k === 'falena' && this.opera() && !this.opera().solido) this.opera().tieniOro = true; this.i = 0; this.ti = 0; this.tutto = 0;
  }
  // ---- mattoni: ogni passo ha (all'inizio, è finito?, durata massima)
  va(x, y, corre = false, max = 9) { const X = typeof x === 'function' ? x : () => x; return { max, fa: (v) => { const a = X(), d = Math.hypot(v.x - a, v.y - y); if (d < .06) return true; if (v.stato === 'fermo') v.vai(a, y, null, corre); else if (v.stato === 'cammina' && v.meta) v.meta.x = a; return false; } }; }
  stai(s, inizio, durante) { return { max: s, inizio, fa: durante || (() => false) }; }
  esce(l, F, y = 0, corre = false) { return { ...this.va(l * F, y, corre, 9), inizio: (v) => { if (this.d) this.d.dura = Math.min(this.d.dura || 9, (this.d.stato === 'sta' ? this.d.t : 0) + 3); v.fuoco = null; if (v.stato !== 'fermo' && v.stato !== 'cammina') v.fermo(); } }; }
  tieni() { const d = this.opera(); if (d) { this.d = d; d.dura = 60; } return d; }
  // aspetta che il disegno sia finito e posato
  aspetta(max = 9) { return { max, fa: () => { const d = this.tieni(); return !d || d.stato === 'sta'; } }; }
  cisei() { return this.d && this.d.stato !== 'via' && this.disegni.lista.includes(this.d); }
  // ================ PICCIONE: ha visto da mangiare. Due colpi di becco e l'opera non c'è più
  piccione(v, l, F) {
    const X = () => this.vita.x + l * (this.stretto ? .34 : .66), y = this.stretto ? -.55 : -.05, giu = () => V(v.x - l * .30, .30, v.y + .22); return [this.va(X, y, true), this.aspetta(), { max: 1.1, inizio: () => { if (this.cisei()) this.disegni.vola(this.d, giu(), .17, 60); v.gira = -l * 38; }, fa: () => { if (this.cisei()) v.fuoco = this.d.g.position; return false; } },
      { max: 1.0, inizio: () => { if (this.cisei()) { v.cambia('becca'); this.colpi = 0; } }, fa: () => { if (this.cisei() && v.s > .10 && this.colpi === 0) { this.colpi = 1; for (let i = 0; i < 14; i++) this.disegni.granello(this.d.g.position); this.d.r *= .8; this.d.g.scale.setScalar(this.d.r); } if (this.cisei() && v.s > .32) this.disegni.sciogli(this.d); return false; } },
      this.stai(1.8, () => { v.fuoco = this.cam.position; v.gira = undefined; v.apre = -9; }), this.stai(.3), this.esce(l, F, y, true)]; }
  // ================ GATTO: passa di lì, valuta. Quasi mai gli piace
  gatto(v, l, F) { const X = () => this.vita.x + l * .82; return [this.va(X, -.35, true), this.aspetta(), { max: 5.4, inizio: () => { if (!this.cisei()) return; v.opera = this.d.g.position; v.bella = Math.random() < .3; v.durata = 2.3; v.gira = -l * 34; v.cambia('giudica'); }, fa: () => v.stato === 'fermo' }, { ...this.esce(l, F, -.35, true), inizio: () => { v.gira = undefined; if (this.d) this.d.dura = this.d.t + 1.5; } }]; }
  // ================ FORMICA: l'opera è finita? Allora si sgombera
  formica(v, l, F) {
    const mani = () => { const a = v.c.mondo('mano.L', true), b = v.c.mondo('mano.R', true); return a.add(b).multiplyScalar(.5).add(V(0, this.r * .80, .02)); }, y = .34; this.r = this.stretto ? .13 : .19; const segue = () => { if (this.cisei() && v.porta && this.d.stato === 'sta') { const m = mani(); this.d.a.p.copy(m); this.d.g.position.x = m.x; this.d.g.position.z = m.z; } };
    return [this.va(() => this.vita.x + l * .34, y, true, 7), this.aspetta(), this.va(() => this.vita.x + l * .30, y), { max: 1.8, inizio: () => { v.gira = 0; if (this.cisei()) { v.cambia('solleva'); this.sceso = false; } }, fa: () => { if (!this.cisei()) return true; v.fuoco = this.d.g.position; if (v.porta && !this.sceso) { this.sceso = true; this.disegni.vola(this.d, mani(), this.r, 60); } return this.sceso && this.d.stato === 'sta' && (segue(), true); } },
      { ...this.va(l * F, y, false, 14), inizio: () => { v.gira = undefined; v.fuoco = null; if (v.stato !== 'fermo') v.fermo(); }, sempre: segue }, { max: .1, inizio: () => { if (this.cisei()) { this.d.stato = 'via'; this.d.t = .5; } v.porta = false; }, fa: () => true }]; }
  // ================ FALENA: il tratto d'oro è la cosa più luminosa che c'è. Lo mangia dall'inizio, mentre Zack lo sta ancora facendo
  falena(v, l, F) {
        v.pp.set(l * F, 1.15, .1); v.vv.set(0, 0, 0); v.luce = 0; v.cambia('vola'); return [{ max: 9, fa: () => { const d = this.tieni(); if (!d) return true; v.preda = d.mondo(d.punto(d.mangiato || 0).p); return d.u > .25 && v.pp.distanceTo(v.preda) < .30; } },
      { max: 12, fa: () => { if (!this.cisei()) return true; const d = this.d; d.mangiato = Math.min(d.u, (d.mangiato || 0) + this.dt / 5.5); d.sporco = true; v.preda = d.mondo(d.punto(d.mangiato).p); if (Math.random() < this.dt * 14) this.disegni.granello(v.preda, .4); if (d.mangiato >= .985) { d.stato = 'via'; d.t = .5; return true; } return false; } },
      this.stai(2.2, () => { v.preda = null; v.meta3 = V(this.vita.x + l * .34, .55, .35); v.luce = 1; }, () => { v.luce = Math.max(v.luce, .9); return false; }), { max: 5, inizio: () => { v.meta3 = V(l * (F + .3), 1.3, 0); }, fa: () => Math.abs(v.x) > F - .1 }]; }
  // ================ TARTARUGA: sente la musica. Non chiede niente a nessuno
  tartaruga(v, l, F) { const y = -1.55; return [this.va(() => this.vita.x + l * .92, y, true), this.stai(8.5, () => { v.gira = -l * 8; v.mossa = 1; }), { max: 1.6, inizio: () => { v.tocca('corpo'); }, fa: () => v.stato === 'fermo' }, this.stai(1.6), { ...this.esce(l, F, y, true), inizio: () => { v.gira = undefined; if (v.stato !== 'fermo') v.fermo(); } }]; }
  // ================ GABBIANO: vuole la piuma. Arriva in punta di piedi, e proprio allora a Zack serve
  gabbiano(v, l, F) {
    const y = -.42, pi = () => V(this.vita.x, 1.02, this.vita.y - .05); v.zitto = true; return [{ ...this.va(() => this.vita.x + l * 1.14, y, false, 9), sempre: () => { v.fuoco = pi(); } }, this.stai(1.5, () => { v.gira = -l * 62; v.zitto = true; }, () => { v.fuoco = pi(); return false; }),
      { max: 4.2, inizio: () => { this.vita.meta = null; if (!['preso', 'offeso', 'disegna'].includes(this.vita.stato)) this.vita.disegna(); }, fa: () => { v.fuoco = this.vita.op?.d?.g.position || pi(); if (this.vita.inMano && !this.deluso) { this.deluso = true; v.quanto = 2.8; v.cambia('delusione'); } return this.deluso && v.stato === 'fermo'; } }, { ...this.esce(l, F, y), inizio: () => { this.deluso = false; v.zitto = false; v.gira = undefined; v.fuoco = null; if (v.stato !== 'fermo') v.fermo(); } }]; }
  // ----
  via() { if (this.v) { this.v.stato = 'fuori'; this.v.c.G.visible = false; this.v.gira = undefined; this.v.zitto = this.v.porta = false; } if (this.d && this.d.stato !== 'via') this.d.dura = Math.min(this.d.dura || 5, 5); this.deluso = false; this.chi = this.v = this.d = null; this.om.visible = false; this.attesa = this.prova ? 3 : caso(12, 24); }
  zona(P) { const v = this.v; if (!v || v.stato === 'fuori') return null; v.c.G.updateMatrixWorld(true); for (const [n, o, r] of v.zone()) { const m = v.c.mondo(o), q = P(m.z); if (q && Math.hypot(q.x - m.x, q.y - m.y) < r) return n; } return null; }
  vive(dt) {
    this.dt = dt; const z = this.vita; if (!this.chi) { this.attesa -= dt; if (this.attesa < 0 && this.attivo && !['preso', 'offeso', 'dorme'].includes(z.stato)) { const o = z.op; if (o && ['traccia', 'guarda'].includes(o.fase) || this.prova && this.attesa < -1) { if (this.prova && !['gabbiano', 'tartaruga'].includes(this.prova) && !this.opera()) { if (!z.op) z.disegna(); } else { const k = this.scegli(); if (k) this.chiama(k); } } else if (this.attesa < -7 && z.stato === 'fermo') { const k = this.scegli(); if (!['gabbiano', 'tartaruga'].includes(k)) { this.prenota = k; const F = k === 'piccione' ? CIBO : ['cubista', 'cesare', 'poltrona', 'telefono', 'sfera', 'teiera']; z.voglio = F[Math.floor(Math.random() * F.length)]; z.disegna(); this.attesa = -1; } else this.chiama(k); } } return; }
    const v = this.v; if (!v) return; this.tutto += dt; const p = this.passi[this.i]; if (!p || v.stato === 'assente' || this.tutto > 45) return this.via(); if (this.ti === 0 && p.inizio) p.inizio(v); this.ti += dt; const fine = p.fa(v); if (p.sempre) p.sempre(); if (fine || this.ti > p.max) { this.i++; this.ti = 0; }
    v.cam.copy(this.cam.position); v.vive(dt); if (p.sempre) p.sempre();
    // Zack lo segue con gli occhi. Tutto qui
    if (z.stato === 'fermo' && Math.abs(v.x) < this.mx) { z.fuoco = this.ti % 5 > 3.8 ? 'camera' : V(v.x, v.alto + v.c.alto * .75, v.y + .1); z.umore = .16; z.prossima = Math.max(z.prossima, .8); }
    const L = { gatto: [.95, 2.3], tartaruga: [.95, .7], piccione: [1.15, .8], gabbiano: [1.5, 1.0], formica: [.5, .36], falena: [.42, .28] }[this.chi], a = v.yaw * Math.PI / 180, k = this.chi === 'gatto' ? .55 : 0; this.om.visible = true; this.om.position.set(v.x - Math.sin(a) * k, .0015, v.y - Math.cos(a) * k); this.om.rotation.z = a; const h = 1 + v.alto; this.om.scale.set(L[0] * h, L[1] * h, 1); this.om.material.uniforms.a.value = 1 / (1 + 3 * v.alto);
  }
}
