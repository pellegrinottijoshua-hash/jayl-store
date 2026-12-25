// regia.js — più personaggi insieme nel panna, e le gag scritte come copioni. Un copione è una funzione* : ogni yield è un'attesa (secondi, oppure [è successo?, al massimo quanti secondi]).
// Intanto ognuno continua a vivere col suo carattere: il copione dice solo dove andare, cosa fare e chi guardare.
import * as THREE from 'three';
import { V } from './corpo.js';
const st = (x, a, b) => Math.min(b, Math.max(a, x)), caso = (a, b) => a + Math.random() * (b - a);
const OMBRA = { gatto: [.95, 2.3, .55], tartaruga: [.95, .7, 0], piccione: [1.15, .8, 0], gabbiano: [1.5, 1, 0], formica: [.5, .36, 0], falena: [.42, .28, 0] };
export class Palco {
  constructor({ ospiti, vita, disegni, cam }) { Object.assign(this, { ospiti, vita, disegni, cam }); this.g = new THREE.Group(); ospiti.scena.add(this.g); this.A = {}; this.mx = 2.5; this.vero = 2.5; this.copione = null; this.nome = null; this.acceso = false; this.pausa = 2.5; this.segue = []; this.ultime = []; }
  get x() { return this.g.position.x; }
  // ---- chi c'è
  async entra(k, x, y = 0, lato = Math.sign(x) || 1) {
    let v = this.A[k]?.v; if (!v) { v = await this.ospiti.prepara(k); if (!this.acceso) return; if (!this.A[k]) { const om = this.ospiti.om.clone(); om.material = this.ospiti.om.material.clone(); this.A[k] = { v, om, L: OMBRA[k] }; this.g.add(om); } this.g.add(v.c.G); Object.assign(v, { ospite: true, base: 0, meta: null, dopo: null, poi: null, preda: null, meta3: null, fuoco: null, gira: undefined, porta: false, zitto: false, punto: null, alto: 0, vel: 0, x: lato * (this.vero + v.c.alto * .6 + .3) * (1 - Math.min(0, y) / 6), y }); v.yaw = -90 * lato; if (v.pp) v.pp.set(v.x, 1.1, .1); v.cambia(v.pp ? 'vola' : 'fermo'); }
    v.campo = [-9, 9]; v.largo = this.vero; if (v.pp) v.meta3 = V(x, .9, y); else v.vai(x, y, null, true); return v; }
  c(k) { return this.A[k]?.v; }
  via(k) { const a = this.A[k]; if (!a) return; a.v.cambia('fuori'); a.v.c.G.visible = false; a.v.ospite = true; a.v.porta = false; a.v.gira = undefined; this.ospiti.scena.add(a.v.c.G); this.g.remove(a.om); a.om.material.dispose(); delete this.A[k]; }
  libera() { this.stop(); for (const k in this.A) this.via(k); }
  // ---- le parole del copione
  va(k, x, y = 0, corre = true) { const v = this.c(k); if (!v) return 0; v.gira = undefined; v.fuoco = null; v.vai(x, y, null, corre); return [() => v.stato !== 'cammina', 7]; }
  arriva(k) { return [() => { const v = this.c(k); return v && v.stato !== 'cammina' && Math.abs(v.x) < this.vero + .4; }, 8]; }
  esce(k, lato = 1, corre = true) { const v = this.c(k); if (!v) return 0; v.gira = undefined; v.fuoco = null; if (v.pp) { v.preda = null; v.meta3 = V(lato * (this.vero + .5), 1.2, 0); return [() => Math.abs(v.x) > this.vero + .3 && (this.via(k), true), 5]; } if (!['fermo', 'cammina'].includes(v.stato)) v.fermo(); const F = lato * (this.vero + v.c.alto * .8 + (k === 'gatto' ? 1.2 : .4)) * (1 - Math.min(0, v.y) / 6); v.vai(F, v.y, null, corre); return [() => v.stato !== 'cammina' && (this.via(k), true), 9]; }
  guarda(P, ...chi) { for (const k of chi) { const v = this.c(k); if (v) v.fuoco = P === 'cam' ? v.cam : typeof P === 'string' ? this.testa(P) : P; } }
  testa(k) { const v = this.c(k); return v ? V(v.x, v.alto + v.c.alto * .8, v.y + .1) : k === 'zack' ? V(this.vita.x - this.x, .7, this.vita.y) : null; }
  volta(k, a) { const v = this.c(k); if (v) v.gira = a; }
  fai(k, s, extra) { const v = this.c(k); if (!v) return; v.meta = null; if (extra) Object.assign(v, extra); v.cambia(s); }
  zack(x, y = .1) { const z = this.vita; z.casa = { x: this.x + x, y: 0 }; if (['fermo', 'cammina', 'dorme'].includes(z.stato) && Math.abs(z.x - this.x - x) > .12) z.vai(this.x + x, y); return [() => z.stato !== 'cammina', 5]; }
  disegna(nome, posto) { const z = this.vita; z.dove = posto && (() => ({ p: V(this.x + posto.x, posto.h || .8, posto.y ?? .16), r: posto.r })); if (z.stato === 'offeso') z.cambia('fermo'); z.voglio = nome; z.disegna(); }
  opera() { return this.disegni.lista.filter((d) => d.solido && d.stato !== 'via').at(-1); }
  // ---- la formica porta via qualcosa: a ogni istante la cosa sta sulle sue mani
  mani(v) { return v.c.mondo('mano.L', true).add(v.c.mondo('mano.R', true)).multiplyScalar(.5); }
  // ================ i copioni
  gioca(nome) { this.stop(); this.nome = nome; this.vita.scenaDi = () => { const k = Object.keys(this.A).filter((q) => Math.abs(this.A[q].v.x) < this.vero), P = k.length ? this.testa(k[Math.floor(Math.random() * k.length)]) : null; return P && P.setX(P.x + this.x); }; this.copione = COPIONI[nome].f(this); this.att = 0; this.tt = 0; this.quando?.(nome); }
  stop() { this.copione = null; this.segue = []; this.vita.dove = this.vita.scenaDi = null; if (this.nome) this.quando?.(null); this.nome = null; this.pausa = 5; for (const k in this.A) { const v = this.A[k].v; v.gira = undefined; v.fuoco = null; if (!v.pp && !['fermo', 'cammina'].includes(v.stato)) { v.alto = 0; v.fermo(); } } }
  passo(dt) { let n = 0; while (this.copione && n++ < 20) { if (typeof this.att === 'number') { this.att -= dt; dt = 0; if (this.att > 0) return; } else if (Array.isArray(this.att)) { this.tt += dt; dt = 0; if (!this.att[0]() && this.tt < this.att[1]) return; } const r = this.copione.next(); if (r.done) { const f = this.nome; this.copione = null; this.nome = null; this.segue = []; this.vita.dove = this.vita.scenaDi = null; this.pausa = caso(4, 7); this.ultime = [...this.ultime, f].slice(-2); this.quando?.(null); return; } this.att = r.value ?? 0; this.tt = 0; } }
  vive(dt, punto) {
    if (!this.acceso) return; if (this.copione) this.passo(dt); else if (this.auto) { this.pausa -= dt; if (this.pausa < 0) { const N = Object.keys(COPIONI).filter((n) => !this.ultime.includes(n)); this.gioca(N[Math.floor(Math.random() * N.length)]); } }
    for (const k in this.A) { const { v, om, L } = this.A[k]; v.cam.copy(this.cam.position); v.cam.x -= this.x; if (punto) v.guarda(punto); v.vive(dt); const a = v.yaw * Math.PI / 180, h = 1 + v.alto; om.visible = v.stato !== 'fuori'; om.position.set(v.x - Math.sin(a) * L[2], .0015 + v.y * .0002, v.y - Math.cos(a) * L[2]); om.rotation.z = a; om.scale.set(L[0] * h, L[1] * h, 1); om.material.uniforms.a.value = 1 / (1 + 3 * v.alto); }
    for (const f of this.segue) f(dt);
  }
  zona(P) { for (const k in this.A) { const v = this.A[k].v; if (v.stato === 'fuori') continue; for (const [n, o, r] of v.zone()) { const m = v.c.mondo(o), q = P(m.z); if (q && Math.hypot(q.x - m.x, q.y - m.y) < r) return [k, n]; } } return null; }
}
export const COPIONI = {
  // Zack disegna una ciambella. La vogliono in tre, si controllano a vicenda. La formica lavora.
  lunch: { titolo: 'Lunch', *f(S) {
    const m = S.mx, D = { x: -.12 * m, h: .85, y: .22, r: .25 }; S.esce('tartaruga', 1); S.esce('falena', -1); S.esce('formica', -1); yield S.zack(.30 * m, .05); S.entra('piccione', -.50 * m, .0, -1); S.disegna('ciambella', D); yield 1.6; S.entra('gabbiano', -.72 * m, -.95, -1); S.entra('gatto', .80 * m, -.75, 1); yield [() => S.opera()?.stato === 'sta', 12]; const d = S.opera(); if (!d) return; d.dura = 90; const P = V(D.x, .22, D.y);
    S.volta('piccione', 48); S.volta('gabbiano', 38); S.volta('gatto', -50); S.guarda(P, 'piccione', 'gabbiano', 'gatto'); yield S.arriva('gatto'); S.volta('gatto', -50); S.volta('gabbiano', 38); yield .5;
    S.fai('piccione', 'becca'); yield .25; S.guarda('piccione', 'gabbiano', 'gatto'); S.entra('formica', D.x - .16, .52, -1); yield .7; S.volta('piccione', -30); S.guarda('gabbiano', 'piccione'); yield .9; S.guarda('gatto', 'gabbiano', 'piccione'); S.volta('piccione', 60); S.guarda('gabbiano', 'gatto');
    yield .5; S.guarda('piccione', 'gatto'); yield S.arriva('formica'); const f = S.c('formica'); if (!f || d.stato !== 'sta') return; f.fuoco = P; S.volta('formica', 30); yield .35; S.fai('formica', 'solleva'); yield [() => f.porta, 2]; S.disegni.vola(d, S.mani(f).add(V(0, .20, .0)), .23, 90); yield .5; S.segue.push(() => { if (d.stato === 'via' || !S.c('formica')) return; const q = S.mani(f).add(V(0, .20, 0)); if (d.stato === 'sta') { d.a.p.copy(q); d.g.position.copy(q); } });
    yield .35; f.gira = undefined; f.fuoco = null; f.vai(S.vero + .9, .52, null, false); yield 2.4; S.guarda(P, 'piccione', 'gabbiano', 'gatto'); S.volta('piccione', 48); yield 1.3; S.guarda('cam', 'gatto'); S.fai('piccione', 'ceffo', { grado: 2, lato: 1 }); yield .7; S.fai('gabbiano', 'delusione', { quanto: 2.4 }); S.vita.fuoco = 'camera'; S.vita.batti(true, .6); yield [() => f.x > S.vero + .5, 9]; S.segue = []; f.porta = false; d.stato = 'via'; d.t = .5; S.via('formica'); yield 1.4; } },
  // Il gatto si mette in mezzo. La formica ha un corridoio da liberare.
  removal: { titolo: 'Heavy lifting', *f(S) {
    const m = S.mx; S.esce('tartaruga', 1); S.esce('gabbiano', -1); S.esce('piccione', -1); S.esce('falena', -1); S.zack(.66 * m, .1); S.esce('formica', -1); yield 1; S.entra('gatto', -.12 * m, 0, -1); yield .1; yield S.arriva('gatto');
    for (let giro = 0; giro < 2; giro++) { const g = S.c('gatto'); if (!g) return; S.volta('gatto', 62); S.guarda('cam', 'gatto'); yield giro ? .5 : 1.0; S.entra('formica', g.x - .50, .02, -1); yield .1; yield S.arriva('formica'); const f = S.c('formica'); if (!f) return; S.volta('formica', 60); f.fuoco = V(g.x, 1, 0); yield giro ? .2 : .6; S.fai('formica', 'solleva'); yield [() => f.porta, 2]; let su = 0; const dx = g.x - f.x; S.segue.push((dt) => { su += (1 - su) * Math.min(1, dt * 7); if (!S.c('gatto')) return; g.alto = .50 * su + .012 * Math.sin(f.fase * 12.56) * f.passo; g.x = f.x + dx; g.vel = 0; });
      yield .5; if (!giro) S.vita.batti(true, .3); f.gira = undefined; f.fuoco = null; f.vai(S.vero + 1.9, .02, null, true); yield [() => g.x > S.vero + 1.1, 12]; S.segue = []; f.porta = false; f.meta = null; g.alto = 0; S.via('formica'); if (!giro) { g.x = -(S.vero + 1.4); g.yaw = 90; yield 1.2; g.gira = undefined; g.vai(-.12 * m, 0, null, false); yield .1; yield S.arriva('gatto'); } else S.via('gatto'); }
    S.vita.fuoco = 'camera'; S.vita.batti(true, .4); yield 1.6; } },
  // Il gabbiano si gonfia per farsi grande. Al piccione danno fastidio i palloni.
  balloon: { titolo: 'Balloon', *f(S) {
    const m = S.mx; S.esce('tartaruga', 1); S.esce('formica', -1); S.esce('falena', -1); S.esce('gatto', 1); S.zack(.70 * m, .1); S.entra('gabbiano', 0, 0, -1); yield 1.2; S.entra('piccione', -.62 * m, .1, -1); yield S.arriva('gabbiano'); const g = S.c('gabbiano'); if (!g) return; S.volta('piccione', 60); S.guarda('gabbiano', 'piccione'); g.aposto(3); yield 3.4; S.fai('gabbiano', 'pallone', { x0: undefined }); yield 1.0; S.vita.fuoco = V(S.x, 1.2, -.6); S.vita.prossima = 3; yield .5; S.va('piccione', -.30, -1.05); yield 1.3; const p = S.c('piccione'); if (p) { p.gira = 30; p.fuoco = V(0, 1.4, -1.4); } yield [() => g.stato !== 'pallone' || g.s > 3.28, 3]; S.fai('piccione', 'becca'); yield 1.2; yield S.va('piccione', -.66 * m, .15); S.volta('piccione', 0); S.fai('piccione', 'ceffo', { grado: 4, lato: 1 }); yield 2.2; S.fai('gabbiano', 'rabbia'); yield 1.6; g.aposto(0); yield 4.2; } },
  // La tartaruga balla, gli altri pure. Finché non arriva il gatto.
  police: { titolo: 'Fun police', *f(S) {
    const m = S.mx; S.esce('formica', 1); S.esce('gatto', 1); S.zack(-.78 * m, .1); S.entra('tartaruga', -.34 * m, -1.0, -1); S.entra('piccione', .02 * m, .1, 1); S.entra('gabbiano', .30 * m, -1.1, 1); S.entra('falena', -.45 * m, 0, -1); yield 1.5; yield S.arriva('tartaruga'); const t = S.c('tartaruga'); if (!t) return;
    const festa = (i) => { t.ballo(i, true); S.guarda('tartaruga', 'piccione', 'gabbiano'); S.fai('piccione', 'perno'); S.c('gabbiano')?.smorfia(4); const q = S.c('falena'); if (q) { q.meta3 = V(-.58 * m, 1.25, 0); q.giroT = q.T; } }, zitti = () => { t.fermo(); t.prossima = 9; for (const k of ['piccione', 'gabbiano']) { const v = S.c(k); if (v) { v.fermo(); v.prossima = 9; v.fuoco = S.testa('gatto'); } } const q = S.c('falena'); if (q) q.cambia('nascosta'); };
    festa(0); yield 4.2; festa(2); yield 2.4; S.entra('gatto', .76 * m, .35, 1); yield 1.0; yield S.arriva('gatto'); const g = S.c('gatto'); if (!g) return; S.volta('gatto', -40); zitti(); S.guarda('cam', 'gatto'); yield 2.2; S.vita.fuoco = V(S.x + m, .9, .4); S.vita.prossima = 2; g.gira = undefined; yield S.esce('gatto', 1, false); yield .5; festa(8); yield 3.0; S.entra('gatto', .82 * m, .35, 1); yield .95; zitti(); yield 1.7; S.guarda('cam', 'gatto', 'piccione', 'gabbiano'); S.vita.fuoco = 'camera'; S.vita.batti(true, .5); yield 2.2; } },
};
