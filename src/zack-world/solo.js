// solo.js — una schermata per ogni personaggio, tutta sua: la striscia delle mosse e i tasti (1-0, Q, W, E, R per le prime), frecce, spazio, tocco sulle parti del corpo.
// Nato in motion-lab/zack-vivo/cast.html. L'HTML (nome, frase, fila di bottoni) lo disegna ZackWorldPage.jsx.
import * as THREE from 'three';
import { V } from './corpo.js';
import { INCONTRI } from './gag.js';
import { ATTORI } from './attori.js';
import { nastro } from './nastro.js';
export const TASTI = '1234567890qwer';
// quanto e' alta la schermata in metri (= quanto lui e' grande), su computer e su telefono; larghezza dell'ombra; spazio che gli serve ai lati
export const CHI = { tartaruga: { a: 2.70, s: 3.57, om: [1.04, 1.2, 0] }, piccione: { a: 1.70, s: 1.90, om: [1.24, 1.42, 0] }, gabbiano: { a: 2.63, s: 3.64, om: [1.9, 2.18, 0] }, gatto: { a: 2.17, s: 4.0, om: [1.25, 2.5, .55] }, formica: { a: 1.03, s: 1.12, om: [.48, .55, 0] }, falena: { a: .74, s: 1.12, om: [.32, .37, 0] } };
const ss = (p, q, x) => { x = Math.min(1, Math.max(0, (x - p) / (q - p))); return x * x * (3 - 2 * x); };
export class Solo {
  constructor({ radice, ospiti, cam, calmo }) {
    Object.assign(this, { radice, ospiti, cam, calmo }); this.A = {}; this.ora = null; this.quiete = 99; this.daSolo = 0; this.fatti = { clic: 0, dette: [] }; this.nato = performance.now(); this.H = {};
    for (const k in CHI) { const e = radice.querySelector(`[data-z="${k}"]`), f = e.querySelector('.tasti'), b = e.querySelector('.frase'); this.H[k] = { e, f, b, frase: b.textContent, fino: 0, L: [...e.querySelectorAll('h2 span')], o: null }; this.H[k].n = nastro(f, ATTORI[k].prototype.mosse.call({}).map((m) => m[0]), (i) => this.fai(i)); }
    this.ruba = { q: null, attesa: 4 }; this.gag = { piccione: {}, gatto: {} };
  }
  // ---- le visite: dopo un po' passa qualcuno. Se chi usa la pagina fa qualcosa, l'ospite se ne va
  riceve(k, v) { const p = this.visite, t = this.H[k].t; p.libera(); p.g.position.x = t.x; p.mx = p.vero = t.m; p.cielo = t.a * (1 - t.b); p.host = { k, v }; p.copioni = Object.fromEntries(INCONTRI[k].map((f, i) => [k + i, { f }])); p.ultime = []; p.acceso = true; p.pausa = 9; p.finito = () => this.congeda(); }
  congeda() { const p = this.visite, v = p.host?.v; if (!v) return; v.ospite = false; v.alto = v.aria ? v.alto : 0; v.gira = undefined; v.fuoco = null; if (v.stato !== 'fermo' && v.stato !== 'balla' && v.stato !== 'vola') v.fermo?.(); v.prossima = 1.5; if (!v.pp && (Math.abs(v.x) > v.campo[1] + .1 || Math.abs(v.y) > .4)) v.vai(Math.max(v.campo[0], Math.min(v.campo[1], v.x)) * .5, 0, null, true); this.daSolo = 0; this.quiete = 6; p.pausa = 8 + Math.random() * 6; }
  interrompi() { const p = this.visite; if (!p?.nome) return; p.stop(); this.congeda(); for (const k in p.A) { const e = p.esce(k, p.A[k].v.x < 0 ? -1 : 1, true); if (e) p.segue.push(() => p.A[k] && e[0]()); } p.pausa = 14; }
  chiunque(dt) { const p = this.visite, v = this.v; if (!p.acceso) return; if (!v || this.ora !== p.host.k) return; p.host.v = v; if (p.nome) v.ospite = true; else if (this.quiete < 5 || !v.libero && v.stato !== 'fermo' || this.ruba.q || v.aria) p.pausa = Math.max(p.pausa, 2.5); else if ((p.pausa -= dt) < 0) { const N = Object.keys(p.copioni).filter((n) => !p.ultime.includes(n)); v.ospite = true; p.gioca(N[Math.floor(Math.random() * N.length)]); } p.vive(dt); }
  ferma() { for (const k in this.H) { this.H[k].n.butta(); this.H[k].b.textContent = this.H[k].frase; } this.rimetti(); for (const k in this.A) this.A[k].om.material.dispose(); }
  pianta(tappe, W) { this.W = W; for (const t of tappe) if (CHI[t.z]) { this.H[t.z].t = t; if (this.A[t.z]) this.scala(t.z); } }
  scala(k) { const a = this.A[k], t = this.H[k].t, v = a.v, m = Math.max(.05, t.m - v.c.alto * .42 - (k === 'gatto' ? .75 : 0)); a.g.position.set(t.x, 0, 0); if (this.mio(k)) { v.campo = [-m, m]; v.largo = t.m; v.tetto = t.a * (1 - t.b) - v.c.alto * 1.7; } }
  mio(k) { const a = this.A[k]; return !!a && a.v.c.G.parent === a.g; }
  get v() { return this.ora && this.mio(this.ora) ? this.A[this.ora].v : null; }
  // ---- entra in scena quando ci si ferma sulla sua schermata; esce quando la schermata non si vede piu'
  async entra(k) {
    this.ora = k; const v = await this.ospiti.prepara(k); if (this.ora !== k) return; let a = this.A[k]; if (!a) { const om = this.ospiti.om.clone(); om.material = this.ospiti.om.material.clone(); om.visible = true; a = this.A[k] = { v, om, g: new THREE.Group() }; a.g.add(om); this.ospiti.scena.add(a.g); }
    if (this.mio(k) && v.stato !== 'fuori') return; a.g.add(v.c.G); Object.assign(v, { ospite: false, base: v.base0, gira: undefined, meta: null, dopo: null, poi: null, preda: null, meta3: null, fuoco: null, porta: false, zitto: false, punto: null, alto: 0, volo: undefined, vel: 0, prossima: 2 }); this.scala(k); if (k === 'gatto') v.dice = (q) => this.sentenza(q, v); if (k === 'formica') v.ruba = () => { this.daSolo = -8; this.quiete = 99; this.ruba.attesa = 0; v.mosso = -99; }; v.entra(); this.daSolo = 0; this.riceve(k, v);
  }
  lascia(k) { if (this.visite.host?.k === k) { this.visite.acceso = false; this.visite.libera(); this.visite.host = null; } if (this.ora === k) this.ora = null; if (this.mio(k)) { const v = this.A[k].v; v.cambia('fuori'); v.c.G.visible = false; v.porta = false; v.poi = v.dopo = v.meta = null; if (k === 'gatto') v.dice = null; this.ospiti.scena.add(v.c.G); } this.rimetti(k); const r = this.H[k]; r.i = undefined; r.b.textContent = r.frase; r.n.segna(-1); }
  rimetti(k) { for (const n of k ? [k] : Object.keys(this.H)) for (const l of this.H[n].L) { l.style.transform = l.style.opacity = l.style.visibility = ''; } if (!k || k === 'formica') this.ruba = { q: null, attesa: 4 }; if (this.gag[k]) this.gag[k] = {}; }
  // ---- schermo <-> mondo, dentro la sua schermata (la camera e' gia' la sua)
  px(P) { const t = this.H[this.ora].t, q = P.clone().project(this.cam); return [(q.x + 1) / 2 * this.W, (1 - q.y) / 2 * t.S]; }
  mondo(x, y) { const t = this.H[this.ora].t; return V((x / this.W * 2 - 1) * t.m, (1 - y / t.S - t.b) * t.a, .2); }
  zona(e, alto) { const v = this.v; if (!v || v.stato === 'fuori') return null; const t = this.H[this.ora].t, u = t.S / t.a; this.A[this.ora].g.updateMatrixWorld(true); for (const [n, o, r] of v.zone()) { const [x, y] = this.px(v.c.mondo(o)); if (Math.hypot(e.clientX - x, e.clientY - alto - y) < r * u * (e.pointerType === 'touch' ? 1.2 : 1)) return n; } return null; }
  locale(P) { return P.clone().setX(P.x - this.H[this.ora].t.x); }
  tocco(e, alto, P0) {
    const v = this.v, k = this.ora; if (!v) return; const P = this.locale(P0), z = this.zona(e, alto); this.interrompi(); this.quiete = 0; this.fatti.clic++; if (z && k === 'gatto') this.fatti.toccato = true;
    if (z) { v.tocca(z); if (k === 'tartaruga' && v.stato === 'balla') this.scrivi(v.mossa, v.mosse()[v.mossa][0]); } else if (P.y > v.c.alto * 1.06) v.salta(); else if (k === 'falena') v.passi(P.x > v.x ? 1 : -1); else if (k === 'gatto') { if (v.libero) { v.qui = V(P.x, P.y, .3); v.cambia('posto'); } } else if (v.libero) v.vai(Math.min(v.campo[1], Math.max(v.campo[0], P.x)), 0);
  }
  tasto(e) { const i = TASTI.indexOf(e.key.toLowerCase()), v = this.v; if (e.key.length === 1 && i >= 0) { if (!e.repeat) this.fai(i); return true; } if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { this.interrompi(); this.quiete = 0; v?.passi(e.key === 'ArrowLeft' ? -1 : 1); return true; } if (e.key === ' ' && !e.target.closest?.('button, a')) { this.interrompi(); this.quiete = 0; if (v && !['assente', 'fuori'].includes(v.stato)) v.salta(); return true; } return false; }
  // ---- le mosse: una per ogni voce della striscia
  fai(i, solo = false) { if (!solo) this.interrompi(); const v = this.v, M = v?.mosse(); if (!M || !M[i] || v.porta || ['fuori', 'solleva', 'assente', 'cade'].includes(v.stato)) return; if (!solo) this.quiete = 0; v.meta = v.dopo = null; if (v.aria) { v.aria = null; v.alto = 0; } if (v.stato === 'cammina') v.fermo(); M[i][1](); this.scrivi(i, M[i][0]); }
  scrivi(i, nome) { const r = this.H[this.ora]; r.b.textContent = nome; r.i = i; r.fino = 3.4; r.n.segna(i); }
  // ---- le sentenze del gatto: nascono da quello che hai fatto davvero qui dentro
  sentenza(q, v) {
    const f = this.fatti, min = Math.floor((performance.now() - this.nato) / 60000), L = { tu: ['No.', 'He has seen better. Today.', '2 out of 10.', 'He expected this.', 'Hm. No.'], vicino: ['Closer did not help.', 'It is worse up close.', 'He found something. He will not say what.'], lettere: ['Three letters. One too many.', 'The A is trying too hard.', 'He would have centered it.'], spalle: ['Still there?', 'He hoped you had left.', 'This is his good side.'], quasi: ['Oh.'], no: ['No.', 'It passed.', 'Never mind.'], caduta: ['It could not take it.', 'It knew.', 'He only looked at it.'], lungo: ['The rest is coming.', 'He is not waiting for himself.'], sciolto: ['Too tired to judge. Still judging.', 'You did this.'], posto: ['Not there.', 'That spot. Why.', 'He would not have clicked.', 'Nothing there. Like before.'], toccato: v.tocchi.length ? ['You touched him. Noted.', 'With that hand?'] : ['He just remembered you.', 'Disappointing.'] }[q].slice();
    if (q === 'tu') { if (f.clic > 5) L.push(`${f.clic} clicks. For what.`, `${f.clic} clicks. For what.`); if (min >= 2) L.push(`${min} minutes here. A choice.`); if (new Date().getHours() < 6) L.push('You should be asleep.', 'You should be asleep.'); if (v.rapido > 2) L.push('Slower. Still no.'); if (matchMedia('(hover: none)').matches) L.push('That thumb. No.'); if (!f.clic) L.push('You did nothing. Best part so far.'); if (f.toccato) L.push('He remembers the petting.'); }
    let M = L.filter((x) => !f.dette.includes(x)); if (!M.length) M = L; const t = M[Math.floor(Math.random() * M.length)], r = this.H.gatto; f.dette = [t, ...f.dette].slice(0, 9); r.b.textContent = t; r.i = r.i ?? -1; r.fino = 3.6;
  }
  // ---- la formica porta via le lettere del suo nome, una alla volta. Se cambi schermata tornano tutte
  mani(v) { const p = this.px(v.c.mondo('mano.L', true)), q = this.px(v.c.mondo('mano.R', true)); return [(p[0] + q[0]) / 2, Math.min(p[1], q[1])]; }
  metti(q, x, y, r, s) { q.l.style.transform = `translate(${x - q.o[0]}px, ${y - q.o[1]}px) rotate(${r}deg) scale(${s})`; }
  posto(l) { const b = l.getBoundingClientRect(), s = this.H[this.ora].e.getBoundingClientRect(); return [b.left - s.left + b.width / 2, b.top - s.top + b.height / 2, b.height]; }
  lettere(v, dt) {
    const R = this.ruba, h = this.H.formica, t = h.t, suolo = this.px(V(t.x, 0, 0))[1];
    if (!R.q) { if (v.stato !== 'fermo' || this.visite.nome) return; R.attesa -= dt; if (v.visto && v.T - v.mosso < 1.2 || this.quiete < 7) R.attesa = Math.max(R.attesa, 2.5); if (R.attesa > 0) return; const L = h.L.filter((l) => l.style.visibility !== 'hidden'); if (!L.length) { if (R.attesa < -3) { this.rimetti('formica'); v.vai(0, 0); } return; } const l = L[Math.floor(Math.random() * L.length)], [x, y, al] = this.posto(l), H = al * .80; R.q = { l, o: [x, y], t: 0, h: H, x, y, vy: 0, s: Math.min(1, t.S * .20 / H), fase: 'cade' }; v.fuoco = V(0, .1, .3); }
    const q = R.q; q.t += dt;
    if (q.fase === 'cade') { const terra = suolo - q.h * q.s / 2; q.vy += t.S * 3.2 * dt; q.y += q.vy * dt; if (q.y > terra) { q.y = terra; q.vy *= -.28; if (Math.abs(q.vy) < t.S * .05) { q.fase = 'va'; const X = (q.x / this.W * 2 - 1) * t.m; v.fuoco = V(X, .1, .1); v.vai(X, 0, () => { v.cambia('solleva'); v.poi = () => { q.fase = 'porta'; v.fuoco = null; const via = X > 0 ? 1 : -1; v.vai(via * (t.m + .5), 0, () => { q.l.style.visibility = 'hidden'; v.porta = false; v.cambia('assente'); v.yaw = -90 * via; R.q = null; R.attesa = 3.2; R.torna = 1.3; }); }; }); } } this.metti(q, q.x, q.y, 0, 1 + (q.s - 1) * Math.min(1, q.t * 4)); }
    else if (q.fase === 'va') { if (v.stato === 'solleva' && v.s > .45) { const u = Math.min(1, (v.s - .45) / .35), [x, y] = this.mani(v); this.metti(q, q.x + (x - q.x) * u, q.y + (y - q.h * q.s * .46 - q.y) * u, 0, q.s); } }
    else { const [x, y] = this.mani(v); this.metti(q, x, y - q.h * q.s * .46, 3 * Math.sin(v.fase * 6.283), q.s); }
  }
  // ---- le lettere nelle gag: il piccione se ne mangia una, il gatto ne fissa una finche' cade. Tornano sempre
  titolo(k, v, dt) {
    const Q = this.gag[k], t = this.H[k].t; if (!['lettera', 'fissa'].includes(v.stato)) { if (Q.l) { Q.l.style.transform = Q.l.style.opacity = ''; Q.l = null; } return; }
    if (!Q.l || Q.dal !== v.dal) { if (Q.l) Q.l.style.transform = ''; const L = this.H[k].L; let i; do i = Math.floor(Math.random() * L.length); while (i === Q.i); const [x, y, h] = this.posto(L[i]); Object.assign(Q, { dal: v.dal, i, l: L[i], x, y, h, vy: 0, dy: 0, r: 0, vr: 0 }); v[k === 'piccione' ? 'boccone' : 'lettera'] = this.mondo(x, y); }
    const s = v.s, l = Q.l;
    if (k === 'piccione') { const [bx, by] = this.px(v.c.mondo('becco', true)); let u, sc; if (s < .78) { l.style.transform = `translate(${s > .4 ? 3 * Math.sin(s * 60) : 0}px, 0)`; return; } if (s < 1.08) { u = ss(.78, 1.08, s); sc = 1 - .93 * u; } else if (s < 4.15) { l.style.opacity = 0; return; } else { const w = s - 4.15; u = Math.exp(-w * 9); sc = 1 - .93 * u + .22 * Math.exp(-w * 4) * Math.sin(w * 16); } l.style.opacity = 1; l.style.transform = `translate(${(bx - Q.x) * u}px, ${(by - Q.y) * u - (s < 1.08 ? 60 * Math.sin(Math.PI * u) : 0)}px) rotate(${s < 1.08 ? 160 * u : -200 * u}deg) scale(${sc})`; return; }
    const g = ss(.9, 3.2, s); if (s < 3.35) l.style.transform = `translate(${(1.5 + 4 * g) * g * Math.sin(s * 58)}px, ${6 * g}px) rotate(${-7 * g * g}deg) scale(${1 - .10 * g}, ${1 - .16 * g})`; else if (s < 6.2) { const terra = this.px(V(t.x, 0, 0))[1] - Q.h * .33 - Q.y; Q.vy += t.S * 3 * dt; Q.dy += Q.vy * dt; Q.vr += 260 * dt; if (Q.dy > terra) { Q.dy = terra; if (Q.vy > t.S * .15) { Q.vy *= -.32; Q.vr *= .4; } else Q.vy = Q.vr = 0; } Q.r = Math.min(90, Q.r + Q.vr * dt); l.style.transform = `translate(0, ${Q.dy}px) rotate(${-7 - Q.r}deg) scale(.9, .84)`; } else { const u = 1 - ss(6.2, 6.55, s); l.style.transform = `translate(0, ${Q.dy * u}px) rotate(${(-7 - Q.r) * u}deg)`; }
  }
  vive(dt) {
    for (const k in this.A) { const a = this.A[k], v = a.v; a.g.visible = this.mio(k) && !['fuori', 'assente'].includes(v.stato); if (!this.mio(k)) continue; v.cam.copy(this.cam.position); v.cam.x -= a.g.position.x; v.vive(dt); const L = CHI[k].om, h = v.alto + (v.volo || 0), f = 1 + .8 * h / v.c.alto, w = v.yaw * Math.PI / 180; a.om.position.set(v.x - Math.sin(w) * L[2], .002, v.y - Math.cos(w) * L[2]); a.om.rotation.z = w; a.om.scale.set(L[0] * f, L[1] * f, 1); a.om.material.uniforms.a.value = 1 / (1 + 2.2 * h / v.c.alto); }
    const v = this.v, k = this.ora; if (!v) return; const r = this.H[k];
    if (k === 'formica') { const R = this.ruba; if (R.torna > 0 && (R.torna -= dt) <= 0 && v.stato === 'assente') v.vai(0, 0); this.lettere(v, dt); } if (this.gag[k]) this.titolo(k, v, dt);
    if (k === 'tartaruga') { if (v.stato === 'balla' && r.i !== v.mossa) this.scrivi(v.mossa, v.mosse()[v.mossa][0]); else if (['fermo', 'cammina'].includes(v.stato) && r.i !== undefined) r.fino -= dt * 2; } else r.fino -= dt; if (r.fino < 0 && r.i !== undefined) { r.i = undefined; r.b.textContent = r.frase; r.n.segna(-1); }
    if (v.ora !== undefined) { this.scrivi(v.mosse().findIndex((m) => m[0] === v.ora), v.ora); v.ora = undefined; }
    this.quiete += dt; this.daSolo += dt; if (['gatto', 'formica', 'falena'].includes(k) && !this.calmo && !this.visite.nome && this.daSolo > 6.5 && v.libero && this.quiete > 5 && !(v.visto && v.T - v.mosso < 1.5)) { this.daSolo = Math.random() * 3; const n = v.mosse().length - (k === 'formica' ? 1 : 0); let i = Math.floor(Math.random() * n); if (i === r.ultima) i = (i + 1) % n; r.ultima = i; this.fai(i, true); }
  }
}
