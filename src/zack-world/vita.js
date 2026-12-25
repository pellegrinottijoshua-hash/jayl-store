// vita.js — il carattere: cosa fa Zack da solo e come reagisce. Muto, impassibile, mai servizievole: guarda, si annoia, se ne va quando vuole.
import * as THREE from 'three';
import { ss } from './zack.js';
import { FORME } from './tratto.js';
import { FRUTTI, LINEE, Frutto, SCALA } from './frutti.js';
const GR = Math.PI / 180, stringi = (x, a, b) => Math.min(b, Math.max(a, x)), caso = (a, b) => a + Math.random() * (b - a);
class Molla { constructor(x, hz, sm = 1) { this.x = x; this.v = 0; this.w = 2 * Math.PI * hz; this.s = sm; } va(a, dt) { this.v += (this.w * this.w * (a - this.x) - 2 * this.s * this.w * this.v) * dt; this.x += this.v * dt; return this.x; } }
const angolo = (a) => ((a + 180) % 360 + 360) % 360 - 180;

export class Vita {
  constructor(zack, { calmo = false } = {}) {
    this.z = zack; this.calmo = calmo; this.T = 0; this.x = 0; this.y = 0; this.alto = 0; this.va = 0; this.yaw = 14; this.fase = 0; this.passo = 0; this.vel = 0;
    this.meta = null; this.casa = { x: 0, y: 0 }; this.campo = [-.6, .6]; this.stato = 'fermo'; this.dal = 0; this.tocchi = []; this.preso = false; this.lancio = 0; this.scorri = 0;
    this.punto = null; this.puntoDal = -99; this.sguardo = new THREE.Vector3(0, .7, 4); this.fuoco = null; this.prossima = 1.5; this.batte = 2; this.lento = false; this.t0batte = -9; this.umore = .10; this.op = null; this.arm = 0; this.armV = 0; this.manoP = new THREE.Vector3(-.3, .5, .1); this.stelo = new THREE.Vector3(-.3, 1, -.05); this.carezza = 0; this.liberi = []; this.scena = null; this.chiudi = 0; this.sveglio = 0;
    const m = (x, h, s) => new Molla(x, h, s); this.m = { sq: m(0, 4.6, .30), sqT: m(0, 5.2, .30), gT: m(0, 2.6, .85), cT: m(0, 2.6, .80), pT: m(0, 2.0, .7), gC: m(0, 1.8, .9), cC: m(0, 2.4, .55), pC: m(0, 2.2, .55), braccia: m(0, 3.2, .42), codaG: m(0, 3.4, .22), codaC: m(0, 3.0, .24), lid: m(.1, 7, .9), ex: m(0, 6.5, 1), ey: m(.7, 6.5, 1), ez: m(4, 6.5, 1), yaw: m(14, 1.5, .95), penz: m(0, 1.8, .35) };
  }
  // ---------- quello che arriva dalla pagina
  guarda(P) {
    const p0 = this.punto, d = p0 ? Math.hypot(P.x - p0.x, P.y - p0.y) : 1; this.punto = P; if (d < .002) return; this.puntoDal = this.sveglio = this.T; if (this.stato === 'dorme') { this.cambia('salto'); return; }
    // girargli attorno in fretta: gli gira la testa
    const a = Math.atan2(P.y - .62, P.x - this.x), da = this.ang === undefined ? 0 : angolo((a - this.ang) / GR), lont = Math.hypot(P.y - .62, P.x - this.x) > .22; this.ang = a; this.giri = (this.giri || 0) * Math.exp(-(this.T - (this.giriT || 0)) * .45) + (lont && Math.abs(da) < 70 ? da : 0); this.giriT = this.T;
    if (Math.abs(this.giri) > 900 && this.stato !== 'preso' && this.stato !== 'offeso' && this.stato !== 'disegna') { this.verso = Math.sign(this.giri); this.giri = 0; this.meta = null; this.cambia('capogiro'); }
  }
  accarezza(q) { if (this.stato === 'fermo' || this.stato === 'coccola') { this.carezza += q; if (this.carezza > .9 && this.stato === 'fermo' && this.T > (this.basta || 0)) this.cambia('coccola'); } }
  tocca() {
    this.tocchi = this.tocchi.filter((t) => this.T - t < 3.2); this.tocchi.push(this.T); if (this.stato === 'offeso') return; this.meta = null;
    if (this.tocchi.length >= 3) { this.cambia('offeso'); this.tocchi = []; } else this.cambia('salto');
  }
  vai(x, y = 0) { if (this.stato === 'offeso' || this.preso) return; this.meta = { x: stringi(x, ...this.campo), y: stringi(y, -.35, .5) }; if (this.stato !== 'salto') this.cambia('cammina'); }
  // tocchi sui pezzi: dove = 'piuma' | 'becco' | 'occhioL' | 'occhioR' | 'corpo'
  toccaPezzo(dove) {
    if (dove === 'corpo' || this.stato === 'offeso' || this.stato === 'dorme') return this.tocca(); if (dove === 'piuma') { if (this.stato !== 'disegna') this.disegna(); return; }
    this.tocchi = this.tocchi.filter((t) => this.T - t < 3.2); this.tocchi.push(this.T); if (this.tocchi.length >= 3) { this.tocchi = []; this.cambia('offeso'); return; } this.meta = null; this.cambia(dove === 'becco' ? 'storto' : 'occhiolino'); this.quale = dove.slice(-1); this.m.cT.v -= 90; this.m.sq.v += .8;
  }
  // tratti = null: disegna quello che vuole lui. Con i tratti (li ha fatti chi usa la pagina) li rifà uguali, ma in oro; dest = dove va a posarsi
  disegna(tratti = null, dest = null, fatto = null) {
    if (this.stato === 'offeso' || this.preso || !this.disegni) return false; if (this.stato === 'disegna') this.lascia(); let frutto = null; if (!tratti) { const F = this.scena && Math.random() < .55 ? LINEE : FORME, k = Object.keys(F).filter((q) => !(this.ultimi || []).includes(q)), q = this.voglio || (k.length ? k : Object.keys(F))[Math.floor(Math.random() * (k.length || Object.keys(F).length))]; this.voglio = null; this.ultimi = [...(this.ultimi || []), q].slice(-8); tratti = FORME[q] || LINEE[q]; if (LINEE[q]) frutto = q; }
    this.meta = null; this.op = { tratti, dest, fatto, frutto, nome: this.ultimi?.at(-1), fase: 'prende', t: 0, d: null }; this.cambia('disegna'); return true;
  }
  // ---- chi usa la pagina fa un segno: Zack lo segue con la piuma, in diretta. Se è alto, la piuma se lo porta su
  segno(P) { if (this.stato === 'offeso' || this.preso || !this.disegni) return false; if (this.stato === 'dorme') this.sveglio = this.T; if (!(this.stato === 'disegna' && this.op?.vivo && this.op.fase !== 'rimette')) { this.lascia(); this.meta = null; this.op = { vivo: true, coda: [], fase: 'prende', t: 0, q: null }; const m = this.inMano; this.cambia('disegna'); if (m) { this.op.fase = 'segue'; this.op.via = true; } } this.op.coda.push({ p: P.clone(), su: true }); return true; }
  segue(P) { if (this.op?.vivo) this.op.coda.push({ p: P.clone() }); }
  finito() { if (this.op?.vivo) this.op.coda.push({ fine: true }); }
  lascia() { const o = this.op; if (!o) return; if (o.vivo) this.disegni.lasciaScia(); if (o.d && (o.d.stato === 'nasce' || o.frutto && !o.pieno)) this.disegni.sciogli(o.d); if (o.fatto) o.fatto(); if (o.f && !o.f.libero) o.f.lascia(new THREE.Vector3(-.2, .3, .1)); this.op = null; }          // interrotto: il disegno si scioglie, la piuma torna in testa
  prendi(si) { if (si && !this.preso) { this.px = this.px ?? this.x; this.pa = this.pa ?? this.alto; this.cambia('preso'); this.meta = null; } if (!si && this.preso) { this.cambia('cade'); } this.preso = si; }
  porta(x, alto) { this.px = x; this.pa = Math.max(0, alto); }
  cambia(s) { if (s !== 'disegna') this.lascia(); this.stato = s; this.dal = this.T; }
  // ---------- un istante di vita
  vive(dt) { const n = Math.ceil(dt / .012); for (let i = 0; i < n; i++) this.pensa(dt / n); this.posa(dt); }
  decide() {          // annoiato: ogni tanto fa qualcosa. Lo sguardo in camera è la sua firma
    const r = Math.random(), F = (x, y, z) => new THREE.Vector3(this.x + x, y, z); this.umore = .10; if (this.scenaDi) { const P = this.scenaDi(); this.fuoco = P && r < .72 ? P : 'camera'; this.prossima = caso(1.1, 2.2); this.umore = .14; return; }          // c'è una gag in corso: lui guarda
    if (this.disegni && !this.visto && this.T > 3) { this.visto = true; this.disegna(); return; } if (this.disegni && Math.random() < (this.calmo ? .1 : .3)) { this.disegna(); return; }
    if (r < .30) { this.fuoco = 'camera'; this.prossima = caso(2.0, 3.6); if (Math.random() < .5) this.batti(true, .9); } else if (r < .50) { this.fuoco = F(caso(1.2, 3) * (Math.random() < .5 ? -1 : 1), caso(.3, 1.3), caso(.8, 2)); this.prossima = caso(1.0, 2.4); }
    else if (r < .60) { this.fuoco = F(.1, 2.6, .9); this.umore = -.05; this.prossima = 1.5; } else if (r < .68) { this.fuoco = F(.1, 0, .7); this.umore = .28; this.prossima = 1.4; }
    else if (!this.calmo) { const a = this.casa.x + caso(-.5, .5) * (this.casa.x ? .5 : (this.campo[1] - this.campo[0]) * .55);          // accanto a una scritta passeggia poco, per non coprirla
       this.vai(Math.abs(a - this.x) < .2 ? this.x + (this.x > this.casa.x ? -.35 : .35) : a, caso(-.15, .3)); this.prossima = caso(1.5, 3); } else this.prossima = 2;
  }
  batti(lento = false, fra = 0) { this.t0batte = this.T + fra; this.lento = lento; this.batte = this.T + fra + caso(2.4, 6); }
  pensa(dt) {
    const M = this.m, s = this.T - this.dal; this.T += dt; let sq = 0, sqT = 0, cC = 0, pC = 0, braccia = .02, lid = this.umore, gira = null, voglio = 0;
    // dove guarda: chi sta usando la pagina, se si è mosso da poco; altrimenti quello che gli va
    const attento = this.punto && this.T - this.puntoDal < 2.6, cam = this.camera || new THREE.Vector3(0, .8, 5); let P = attento ? this.punto : this.fuoco === 'camera' ? cam : this.fuoco || cam; if (attento) { this.fuoco = null; lid = -.10; }
    if (this.stato === 'fermo' && s > 2 && Math.abs(this.x - this.casa.x) > (this.casa.x ? .34 : this.stretto ? .12 : .8)) this.vai(this.casa.x, .05);          // preso, offeso o chiamato altrove: poi torna al suo posto
    if (this.stato === 'fermo' && this.T - this.sveglio > 60) { this.sveglio = this.T; this.cambia('dorme'); }
    this.carezza = Math.max(0, this.carezza - dt * .7); let chiudi = 0, velM = 14;
    if (this.stato === 'fermo' && !attento) { this.prossima -= dt; if (this.prossima < 0) this.decide(); }
    if (this.stato === 'cammina' && this.meta) {
      const dx = this.meta.x - this.x, dy = this.meta.y - this.y, d = Math.hypot(dx, dy); if (d < .02) { this.meta = null; this.cambia('fermo'); this.prossima = caso(.8, 2); sq = .06; } else {
        gira = Math.atan2(dx, dy) / GR; const f = Math.abs(angolo(gira - this.yaw)) < 50 ? 1 : .12, vmax = d > .9 ? 1.05 : .50; voglio = Math.min(vmax, .10 + d * 3) * f; if (!attento) P = new THREE.Vector3(this.x + dx * 3, .72, this.y + dy * 3 + 1.4); lid = attento ? -.10 : .12; } }
    if (this.stato === 'salto') {
      lid = s < .75 ? -.95 : -.2; P = s < .55 ? new THREE.Vector3(this.x, 1.0, 3) : cam; if (s < .11) { sq = .17; sqT = .06; } else if (s < .16) { if (this.alto === 0) { this.va = 1.75; this.lancio = 1; } sq = -.17; sqT = -.05; braccia = 1; } else if (this.alto > 0) { sq = -.09; braccia = 1; }
      if (s > .9) { this.cambia(this.meta ? 'cammina' : 'fermo'); this.fuoco = 'camera'; this.umore = .22; this.prossima = 2.2; this.batti(true, .7); } }
    if (this.stato === 'offeso') { gira = 180 + (this.yaw < 0 ? -360 : 0); lid = .30; P = new THREE.Vector3(this.x, .6, -4); if (s > 3.0 && s < 4.4) { P = new THREE.Vector3(this.x + 2.5, .75, 1.6); lid = .05; gira = 138 + (this.yaw < 0 ? -360 : 0); } if (s > 5.2) { this.cambia('fermo'); this.fuoco = 'camera'; this.umore = .30; this.prossima = 3; } }
    if (this.stato === 'storto') { P = new THREE.Vector3(this.x + .02, .60, this.y + .42); lid = s < .25 ? -.6 : -.15; if (s > 1.3) { P = cam; lid = .25; } if (s > 2.1) { this.cambia('fermo'); this.fuoco = 'camera'; this.umore = .25; this.prossima = 1.5; } }          // tocco sul becco: se lo guarda, con gli occhi storti
    if (this.stato === 'occhiolino') { P = cam; lid = .15; if (s > 1.7) { this.cambia('fermo'); this.fuoco = 'camera'; this.umore = .3; this.prossima = 1.5; } }          // tocco su un occhio: chiude quello e ti guarda con l'altro
    if (this.stato === 'coccola') { P = cam; lid = .3; chiudi = ss(.1, .8, s); velM = 5; cC -= 3; pC += 5 * Math.sin(s * 3.2); if (this.carezza < .08 || s > 3.6) { this.basta = this.T + 5; this.carezza = 0; this.cambia('fermo'); this.fuoco = 'camera'; this.umore = -.1; this.prossima = 2.6; M.pT.v += 260; } }          // gli piace, poi se ne accorge
    if (this.stato === 'capogiro') { const g = s * 9 * this.verso; P = new THREE.Vector3(this.x + 1.6 * Math.cos(g), .72 + 1.1 * Math.sin(g), this.y + 1.5); lid = -.35; const f = 1 - ss(1.6, 2.4, s); pC += 11 * f * Math.sin(s * 5); cC += 7 * f * Math.cos(s * 5); braccia = .3 * f; if (s > 2.4) { this.cambia('fermo'); this.fuoco = 'camera'; this.umore = .28; this.prossima = 2; this.batti(true, .3); } }
    if (this.stato === 'dorme') { P = new THREE.Vector3(this.x + .1, .2, this.y + 1); lid = .5; chiudi = ss(0, 1.6, s); velM = 4; cC += 8 + 2.2 * Math.sin(s * 1.5); if (s > 14) { this.sveglio = this.T; this.cambia('fermo'); this.prossima = 1; } }
    // ---- disegna in aria con la piuma
    let braccio = 0; const T3 = (x, y, z) => new THREE.Vector3(this.x + x, y + this.alto, this.y + z);
    this.inclina = 0; this.mand = 0; this.peso = (this.peso || 0) * Math.exp(-dt * 7); if (this.stato === 'disegna') {
      const o = this.op; o.t += dt * (o.vivo && o.fase === 'prende' ? 1.75 : 1); const t = o.t, passa = (f) => { o.fase = f; o.t = 0; }; gira = 2; braccio = 1; sq = 0; this.scivola = 0; if (this.stretto && !o.vivo) { const d = .19 + this.casa.x - this.x; this.scivola = stringi(d * 6, -.5, .5) * (o.fase === 'prende' ? 1 : .3); this.x += this.scivola * dt; }          // schermo stretto: un passo di lato, così mano e piuma restano dentro
     
      if (o.fase === 'prende') {          // china la testa verso la mano, la piglia alla base, tira: viene via di colpo e la testa rimbalza
        const B = this.radice(), pi = ss(.08, .42, t) * (1 - ss(.68, .92, t)); this.inclina = 25 * pi; cC += 17 * pi; pC -= 5 * pi; lid = t < .30 ? -.12 : .22; P = t < .62 ? T3(-.25, 1.5, .55) : T3(-.6, .75, .5); velM = 30;
        if (t < .16) { this.mira = T3(-.34, .42, .14); sq = .05; braccio = .8; } else if (t < .30) this.mira = T3(-.40, .84, .04); else if (t < .70) { const tira = ss(.46, .68, t); this.mira = B.p.clone().addScaledVector(B.d, .012 + .028 * tira); this.steloA = B.d.clone(); velM = 46; sqT -= .10 * tira; if (t > .46 && !this.inMano) this.inMano = true; }
        else { if (!o.via) { o.via = true; M.sqT.v += 2.6; M.sq.v += 1.1; M.pT.v += 230; M.cT.v -= 130; this.batti(false); } const w = ss(.70, 1.05, t); this.mira = T3(-.34 - .16 * Math.sin(w * Math.PI), 1.02 - .30 * w, .06 + .10 * w); this.steloA = new THREE.Vector3(-.9 + .5 * w, 1, -.2 - .4 * w); velM = 20; }
        if (t > 1.05 && o.vivo) passa('segue'); else if (t > 1.05) { o.d = this.disegni.nuovo(o.tratti, T3(this.stretto ? -.40 : -.54, .60, .17), this.stretto ? .12 : .15); o.dura = stringi(o.d.L * .30, 1.5, 4.6); passa('va'); } }
      else if (o.fase === 'va' || o.fase === 'traccia') {
        const q = o.d.mondo(o.d.punto(o.fase === 'va' ? 0 : o.d.u).p); this.steloA = new THREE.Vector3((this.stretto ? -.12 : -.42) + (q.x - o.d.g.position.x) * 1.6, 1, -.62); this.mira = q.clone().addScaledVector(this.stelo.clone().normalize(), .078); P = q; lid = .12; velM = 40; const e = (q.x - o.d.g.position.x) / o.d.r, h = (q.y - o.d.g.position.y) / o.d.r; pC -= 6 - 2.4 * e; cC -= 1.6 * h; sq = -.02 * h;
        if (o.fase === 'va') { if (t > .34) passa('traccia'); } else { const v = o.d.punto(o.d.u).giu; o.d.u = Math.min(1, o.d.u + dt / o.dura); o.d.sporco = true; this.graffia = (this.graffia || 0) + dt; if (v && this.graffia > .05) { this.graffia = 0; this.disegni.granello(q, .35); } if (o.d.u >= 1) { M.cT.v -= 60; passa('guarda'); } } }
      else if (o.fase === 'segue') {          // la mano insegue la coda dei punti: più è indietro, più corre
        if (!o.q) o.q = this.manoP.clone(); let lung = 0, a = o.q; for (const c of o.coda) if (c.p) { lung += a.distanceTo(c.p); a = c.p; } let passo = Math.max(.7, lung * 7) * dt, n = 0; velM = 60;
        while (o.coda.length && n++ < 60) { const c = o.coda[0]; if (c.fine) { if (o.s) o.s.fine(); o.s = null; o.coda.shift(); o.calma = 0; M.cT.v -= 25; continue; } const d = o.q.distanceTo(c.p); if (d > passo) { o.q.lerp(c.p, passo / d); if (o.s) o.s.punto(o.q); break; } passo -= d; o.q.copy(c.p); o.coda.shift(); if (c.su) { if (o.s) o.s.fine(); o.s = this.disegni.scia(); } if (o.s) { o.s.punto(o.q); if (Math.random() < .25) this.disegni.granello(o.q, .35); } }
        const fa = !!o.s || o.coda.length > 0; o.calma = fa ? 0 : (o.calma || 0) + dt; const q = o.q, vx = stringi((stringi(q.x + .36, this.campo[0] - .12, this.campo[1] + .12) - this.x) * 7, -2.4, 2.4); this.scivola = fa ? vx : 0; this.x += this.scivola * dt; const su = fa ? Math.max(0, q.y - .84) : 0; this.appeso = fa && (su > .01 || this.alto > .02 && this.appeso); if (this.appeso) { this.va = stringi((su - this.alto) * 11, -2.2, 3); this.alto = Math.max(0, this.alto + this.va * dt); M.penz.v += -this.scivola * 30 * dt * 6; }
        const e = q.x - this.x; this.steloA = new THREE.Vector3(stringi(e * .9 + .1, -.5, .5), 1, -.45); this.mira = fa || o.calma < .12 ? q.clone().addScaledVector(this.stelo.clone().normalize(), .078) : T3(-.36, .66, .24); if (!fa) velM = 13; P = fa || o.calma < .45 ? q : cam; lid = fa ? (this.appeso ? -.12 : .10) : .24; gira = stringi(e * 40, -26, 26); pC -= 4 * stringi(-e * 2, -1, 1); if (o.calma > .5 && o.calma - dt <= .5) this.batti(true, .1); if (o.calma > 1.7) { this.appeso = false; passa('rimette'); } }
      else if (o.fase === 'guarda') { if (t - dt <= 0 || !o.volato) { o.volato = true; if (!o.frutto && !o.dest) o.d.nome = o.nome; const de = o.dest || (o.frutto ? { p: T3(this.stretto ? -.40 : -.50, .74, .24), r: .1 * SCALA } : this.posto()); this.disegni.vola(o.d, de.p, de.r, o.frutto ? 60 : o.dest ? 1 : 10); if (o.fatto) { o.fatto(); o.fatto = null; } } this.mira = T3(-.30, .50, .16); this.steloA = new THREE.Vector3(-.5, 1, .1); const tg = o.frutto || o.dest ? 1.1 : 2.5; P = t < tg ? o.d.g.position.clone().add(new THREE.Vector3(0, 0, .3)) : cam; lid = t < tg ? .05 : .22; if (t > tg - .05 && t - dt <= tg - .05) this.batti(true, .25); if (o.d.tonfo) { M.sq.v += o.d.tonfo * .35; o.d.tonfo = 0; } if (t > tg + .9) passa('rimette'); }
      else if (o.fase === 'riempie') {          // la linea d'oro si riempie dal basso: adesso è un frutto, e pesa
        const p = o.d.g.position; if (!o.f) { o.f = new Frutto(o.frutto, this.scena); this.liberi.push(o.f); o.y0 = p.y; } const F = o.f, h = .15, u = ss(0, .75, t); if (t < .85) { F.g.position.copy(p); F.U.taglio.value = p.y - h + 2.1 * h * u; if (Math.random() < dt * 30) this.disegni.granello(new THREE.Vector3(p.x + caso(-.06, .06), F.U.taglio.value, p.z), .4); }
        else { F.U.taglio.value = 9; if (!o.pieno) { o.pieno = true; o.d.dura = 0; o.vy = 0; } }
        const sotto = T3(this.stretto ? -.36 : -.44, .56 - FRUTTI[o.frutto].mano, .26); this.mira = sotto; this.steloA = new THREE.Vector3(-.3, 1, -.2); braccio = ss(.25, .6, t); P = p.clone(); lid = t < .8 ? -.15 : .05; velM = 16;
        if (t > .85) { const su = this.presa(o.frutto); if (!o.preso) { o.vy -= 7 * dt; F.g.position.y += o.vy * dt; F.g.position.x += (su.x - F.g.position.x) * Math.min(1, dt * 14); F.g.position.z += (su.z - F.g.position.z) * Math.min(1, dt * 14); P = F.g.position.clone(); if (F.g.position.y <= su.y) { o.preso = true; o.tp = t; M.sq.v += 1.5; M.pT.v -= 90; this.manoP.y -= .05; this.peso = .06; } } else if (t > o.tp + .55) { o.colpo = 0; passa('mangia'); } } }
      else if (o.fase === 'mangia') {          // se lo porta al becco: morso, mastica piano, morso. Il becco non si apre: lavora
        const F = o.f, D = FRUTTI[o.frutto], n = F.morsi, DUR = 1.25, bocca = this.bocca(), c = Math.min(o.colpo, D.morso.length - 1), fuori = t < .42 ? 1 - ss(0, .42, t) : 0, m = t - .42; gira = 26; lid = .16; P = bocca.p.clone().addScaledVector(bocca.d, .08);
        const morde = m > 0 && m < .20 ? Math.sin(Math.PI * m / .20) : 0, via = m > .14 ? ss(.14, .34, m) * (1 - ss(DUR - .30, DUR, m)) : 0, q = D.morso[c]; this.obiettivo = bocca.p.clone().addScaledVector(bocca.d, q[0] * SCALA + .010 + .092 * via + .10 * fuori - .012 * morde); this.obiettivo.y += q[1] * SCALA - .045 * via - .12 * fuori; this.mira = this.obiettivo.clone(); this.mira.y -= D.mano * SCALA; this.mira.z += .012; this.steloA = new THREE.Vector3(.15, 1, -.25); velM = 24;
        if (morde) { cC += 13 * morde; sqT += .035 * morde;  } if (m > .10 && o.fatto_ !== o.colpo) { o.fatto_ = o.colpo; F.metti(o.colpo + 1); M.cT.v -= 80; for (let i = 0; i < 7; i++) this.disegni.granello(bocca.p.clone().addScaledVector(bocca.d, .03), .45); }
        if (m > .26) { const w = Math.min(1, (m - .26) / .1) * (1 - ss(DUR - .25, DUR - .05, m)); this.mand = .9 * w * Math.max(0, Math.sin((m - .26) * 17)); sqT += .030 * w * Math.sin((m - .26) * 17); pC += 2.2 * w * Math.sin((m - .26) * 8.5); if (m > .45) P = cam; lid = .20; }
        if (m > DUR) { this.mand = 0; o.colpo++; if (o.colpo >= n) passa('molla'); else o.t = .42; } }
      else if (o.fase === 'molla') {          // l'avanzo non lo riguarda più
        gira = 14; const k = ss(0, .38, t); this.obiettivo = null; this.mira = T3(-.40, .50 - .05 * k, .26); this.steloA = new THREE.Vector3(-.3, 1, -.2); P = cam; lid = .24; velM = 11; braccio = 1 - ss(.75, 1.1, t); if (t > .55 && !o.f.libero) { o.f.lascia(new THREE.Vector3(-.28, .35, .1)); this.batti(true, .5); } if (t > 1.5) { this.op = null; this.cambia('fermo'); this.fuoco = 'camera'; this.umore = .22; this.prossima = caso(2.5, 4); } }
      else {          // la ripianta: su, giù, un colpetto. La testa si schiaccia sotto
        const B = this.radice(), pi = ss(0, .30, t) * (1 - ss(.62, .9, t)); this.inclina = 25 * pi; cC += 15 * pi; pC -= 4 * pi; P = T3(-.2, 1.5, .7); lid = .1; velM = 26;
        if (t < .20) { this.mira = T3(-.42, .92, .05); this.steloA = new THREE.Vector3(-.5, 1, -.3); } else if (t < .60) { const g = ss(.36, .48, t); this.mira = B.p.clone().addScaledVector(B.d, .075 - .070 * g); this.steloA = B.d.clone(); velM = 40; if (g > .6 && this.inMano) { this.inMano = false; M.sqT.v += 2.2; M.sq.v += .8; } } else { this.mira = T3(-.36, .55, .10); braccio = .5; }
        if (t > .95 && o.frutto && o.d.stato === 'sta') passa('riempie'); else if (t > .95) { this.op = null; this.cambia('fermo'); this.fuoco = 'camera'; this.umore = .12; this.prossima = caso(1.5, 3); } }
    } else this.inMano = false;
    if (!this.mira) this.mira = T3(-.3, .5, .1); this.armV += ((braccio - this.arm) * 160 - 23 * this.armV) * dt; this.arm = stringi(this.arm + this.armV * dt, 0, 1.0); const km = 1 - Math.exp(-velM * dt); if (this.arm < .03) this.manoP.copy(this.mira); else this.manoP.lerp(this.mira, km); if (this.steloA) this.stelo.lerp(this.steloA, 1 - Math.exp(-14 * dt));
    this.inMn = stringi((this.inMn || 0) + (this.inMano ? 1 : -1) * dt / .07, 0, 1); this.chiudi += (chiudi - this.chiudi) * Math.min(1, dt * 7);
    if (this.stato === 'preso') { lid = s < .5 ? -.8 : .22; P = s < .6 ? P : cam; gira = 0; const vx = (this.px - this.x) * 14, vz = (this.pa - this.alto) * 14; this.x += vx * dt; this.alto += vz * dt; M.penz.v += stringi(vx, -3, 3) * 22 * dt * 6; sq = -.10; braccia = .55; this.va = stringi(vz, -2, 2); this.vxl = stringi(vx, -1.6, 1.6); }
    if (this.stato === 'cade') { lid = -.7; braccia = 1; sq = -.14; this.x += (this.vxl || 0) * dt; if (this.alto === 0 && s > .02) { this.cambia('fermo'); this.fuoco = 'camera'; this.umore = .25; this.prossima = 2.4; this.batti(true, .8); } }
    // peso: in aria cade, a terra si schiaccia
    if (this.stato !== 'preso' && !(this.appeso &&= this.stato === 'disegna') && (this.alto > 0 || this.va > 0)) { this.va -= 9.0 * dt; this.alto += this.va * dt; if (this.alto <= 0) { this.alto = 0; const b = Math.min(1, Math.abs(this.va) / 2.2); M.sq.v += 5.0 * b; M.sqT.v += 1.9 * b; M.cT.v += 160 * b; M.braccia.v -= 6 * b; this.va = 0; } }
    this.x = stringi(this.x, this.campo[0] - .15, this.campo[1] + .15);
    // la pagina che scorre lo tira
    const sc = stringi(this.scorri / 2600, -1, 1); if (this.stato !== 'preso') { sq -= .16 * Math.abs(sc); cC += 7 * sc; braccia += .5 * Math.abs(sc); if (Math.abs(sc) > .12) { lid = -.35; P = new THREE.Vector3(this.x, .7 - 2.2 * sc, 2.2); } M.cT.v += sc * 260 * dt; }
    // girarsi e camminare
    this.vel += stringi(voglio - this.vel, -3.2 * dt, 2.6 * dt); this.x += Math.sin(this.yaw * GR) * this.vel * dt; this.y += Math.cos(this.yaw * GR) * this.vel * dt;
    const versoP = Math.atan2(P.x - this.x, P.z - this.y) / GR; if (gira === null) { const r = angolo(versoP); gira = attento || this.fuoco ? stringi(r, -70, 70) * .45 : 14; if (this.stato === 'preso') gira = 0; if (Math.abs(gira - this.giraFermo) < 13) gira = this.giraFermo; else this.giraFermo = gira; } else this.giraFermo = undefined;
    const prima = this.yaw, tg = this.yaw + (this.stato === 'offeso' ? stringi(gira - this.yaw, -90, 90) : angolo(gira - this.yaw)); M.yaw.x = this.yaw; this.yaw = M.yaw.va(tg, dt); const vy = Math.abs(this.yaw - prima) / dt;
    const forza = stringi((this.vel + (this.stato === 'disegna' ? Math.abs(this.scivola || 0) : 0)) / .28 + (vy > 25 ? vy / 170 : 0), 0, 1); this.passo += (forza - this.passo) * Math.min(1, dt * 9); this.fase = (this.fase + dt * (this.passo > .03 ? Math.max(1.7, this.vel * .55 / (2 * this.falcata())) : 0)) % 1;
    if (this.stato !== 'offeso' && this.stato !== 'cammina' && Math.abs(this.yaw) > 180) this.yaw = angolo(this.yaw);
    const o = Math.sin(2 * Math.PI * this.fase) * this.passo; pC += 6.5 * o; cC += 5 * Math.min(1, this.vel) + (this.vel > .7 ? 7 : 0); if (this.vel > .7) braccia += .25;
    // testa e occhi
    if (this.stato === 'disegna') P = P.clone();
    const rel = stringi(angolo(versoP - this.yaw), -78, 78), alza = Math.atan2(P.y - .72 - this.alto, Math.hypot(P.x - this.x, P.z - this.y)) / GR;
    M.gT.va(rel * .62, dt); M.cT.va(stringi(-alza * .62, -26, 24) - cC * .6, dt); M.pT.va(-this.inclina - pC * .75 + stringi(rel, -40, 40) * .10, dt); M.cC.va(cC, dt); M.pC.va(pC, dt); M.sq.va(sq, dt); M.sqT.va(sqT, dt); M.braccia.va(braccia, dt); M.lid.va(lid, dt); M.penz.va(0, dt); M.ex.va(P.x, dt); M.ey.va(P.y, dt); M.ez.va(Math.max(P.z, this.stato === 'offeso' ? -9 : this.y + .5), dt);
    M.codaG.va(stringi(-(this.yaw - prima) / dt * .06, -22, 22) + 5 * o, dt); M.codaC.va(stringi(-this.va * 9, -20, 20) + (this.vel > .1 ? 4 * Math.sin(4 * Math.PI * this.fase) : 0), dt);
    if (this.T > this.batte && this.stato !== 'salto' && this.stato !== 'occhiolino') this.batti(Math.random() < .25);
  }
  // la punta del becco e dove guarda; e dove sta un frutto appoggiato sulla mano
  bocca() { const b = this.z.ossa.cranio, i = this.z.info.cranio.testa, a = b.localToWorld(new THREE.Vector3(0 - i[0], -.345 - i[1], .588 - i[2])), c = b.localToWorld(new THREE.Vector3(0 - i[0], -.12 - i[1], .588 - i[2])); return { p: a, d: a.clone().sub(c).normalize() }; }
  presa(n) { const p = this.z.ossa['presa_mano.R'].getWorldPosition(new THREE.Vector3()); p.y += FRUTTI[n].mano * SCALA; p.z -= .012; return p; }
  // dopo la posa: il frutto preso sta sulla mano, e gira verso il becco
  tieni(dt) { const o = this.op; if (o && o.f && !o.f.libero && o.preso) { const D = FRUTTI[o.frutto]; o.f.g.position.copy(this.presa(o.frutto)); const k = o.fase === 'riempie' ? 0 : 1, a = o.f.g.rotation; a.y += ((D.gira + this.yaw) * GR * k - a.y) * Math.min(1, dt * 9); } for (const f of [...this.liberi]) { if (f.libero && !f.vive(dt, this.disegni)) this.liberi.splice(this.liberi.indexOf(f), 1); } }
  // dove la piuma è piantata e verso dove punta, adesso
  radice() { const b = this.z.ossa.presa_testa, i = this.z.info.presa_testa, p = b.getWorldPosition(new THREE.Vector3()), d = new THREE.Vector3(...i.coda).sub(new THREE.Vector3(...i.testa)).normalize().applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion())); return { p, d }; }
  posto() { if (this.dove) return this.dove(); const r = this.stretto ? .13 : .20; return { p: new THREE.Vector3(this.x - (this.stretto ? .36 : .66), this.stretto ? .86 : .80, this.stretto ? .30 : .16), r }; }          // dove nasce la cosa vera: accanto a lui, alla sua destra; poi cade lì
  falcata() { return .040 + .045 * Math.min(1, this.vel); }
  posa(dt) {
    const z = this.z, M = this.m, T = this.T, resp = Math.sin(T * 2 * Math.PI * .27), sq = M.sq.x + .012 * resp, su = M.sqT.x - .006 * Math.sin(T * 2 * Math.PI * .27 - .7), p = this.passo, L = this.falcata() * p;
    z.g.position.set(this.x, this.alto, this.y); z.rot('root', this.yaw, 0, 0); const inAria = this.stato === 'preso' ? 1 : stringi(this.alto / .1, 0, 1);
    for (const [n, sx, f0] of [['L', 1, 0], ['R', -1, .5]]) {
      const u = (this.fase + f0) % 1, app = u < .55, a = app ? 1 - 2 * u / .55 : -Math.cos(Math.PI * (u - .55) / .45), h = app ? 0 : Math.sin(Math.PI * (u - .55) / .45); z.sposta('piede.' + n, 0, -a * L, h * .052 * p - .030 * inAria); z.rot('piede.' + n, 0, (app ? 0 : -16 * h + 20 * (1 - h) * (u < .75 ? 1 : -.5)) * p + 30 * inAria + (inAria ? 7 * Math.sin(T * 6 + sx) : 0), sx * 3 * inAria); z.rot('punta.' + n, 0, 14 * inAria + (app ? 0 : 12 * h * p), 0);
    }
    const bob = p * .010 * Math.cos(4 * Math.PI * this.fase); z.schiaccia('corpo', stringi(sq, -.22, .26)); z.sposta('corpo', M.pC.x * .0016, 0, bob - .05 * Math.max(0, sq)); z.rot('corpo', M.gC.x, M.cC.x, M.pC.x + M.penz.x); z.rot('petto', 0, M.cC.x * .3, M.pC.x * .2);
    z.rot('testa', M.gT.x, M.cT.x, M.pT.x - M.penz.x * .5); z.schiaccia('cranio', stringi(su, -.09, .11)); z.rot('coda1', M.codaG.x, M.codaC.x, 0); z.rot('coda2', M.codaG.x * .8, M.codaC.x * .8, 0);
    const b = stringi(M.braccia.x, -.05, 1.1), sv = p * 13 * Math.cos(2 * Math.PI * this.fase); for (const [n, sx] of [['L', 1], ['R', -1]]) { const al = 66 * b + 1.5 * resp; z.rot('braccio.' + n, 0, sx * sv - 8 * b, -sx * al); z.rot('avambraccio.' + n, 0, 0, -sx * 16 * b); z.rot('mano.' + n, 0, 0, -sx * 14 * b * Math.sin(T * 22) * (b > .6 ? 1 : 0)); z.forma('Spalla.' + n, ss(12, 62, al)); z.forma('Tondo.' + n, .6 * ss(20, 66, al)); }
    const tb = T - this.t0batte, D = this.lento ? [.13, .16, .30] : [.06, .03, .11]; const ch = tb < 0 ? 0 : tb < D[0] ? ss(0, D[0], tb) : tb < D[0] + D[1] ? 1 : 1 - ss(D[0] + D[1], D[0] + D[1] + D[2], tb); const oc = this.stato === 'occhiolino' ? ss(0, .1, T - this.dal) * (1 - ss(1.3, 1.6, T - this.dal)) : 0, cL = Math.max(ch, this.chiudi, this.quale === 'L' ? oc : 0), cR = Math.max(ch, this.chiudi, this.quale === 'R' ? oc : 0); z.palpebre(stringi(M.lid.x, -1, .5), cL, cR);
    z.g.updateMatrixWorld(true); z.mano.stelo.copy(this.stelo); z.mano.dove = this.inMn || 0; z.mano.arco = .01; this.tiro = z.braccioA(this.manoP, this.arm, z.mano.dove);
    z.g.updateMatrixWorld(true); z.guarda(new THREE.Vector3(M.ex.x, M.ey.x, M.ez.x), angolo(this.yaw), M.gT.x); z.rot('mandibola', 0, this.mand || 0, 0); z.finisci(dt); this.tieni(dt);
  }
}
