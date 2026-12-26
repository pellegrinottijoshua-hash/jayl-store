// gag.js — gli altri copioni (i primi quattro e la macchina del palco stanno in regia.js). Tre liste:
// HERO = dietro a Zack, nella prima schermata; INCONTRI = chi passa a trovare un personaggio nella sua schermata; ALTRE e DUO = «All together», su computer e su telefono (Zack e uno solo).
// Regole: nessuno tocca la piuma di Zack; nessuno parla; Zack guarda e non commenta.
import { V } from './corpo.js';
import { LINEE } from './frutti.js';
import { BALLI } from './balli.js';
const caso = (a, b) => a + Math.random() * (b - a), uno = (L) => L[Math.floor(Math.random() * L.length)], ballo = (n) => Math.max(0, BALLI.findIndex((b) => b.nome === n));
const TUTTI = ['tartaruga', 'piccione', 'gabbiano', 'gatto', 'formica', 'falena'];
const soli = (S, ...chi) => { S.zack(0, 0); for (const k of TUTTI) if (!chi.includes(k) && S.A[k]) S.esce(k, S.A[k].v.x < 0 ? -1 : 1); };
const quieto = (v, s = 9) => { if (v) { if (!v.aria && !['fermo', 'cammina'].includes(v.stato)) v.fermo(); v.meta = null; if (v.stato === 'cammina') v.fermo(); v.prossima = s; } };
const DIETRO = { tartaruga: -1.5, gabbiano: -1.35, gatto: -.75, piccione: -.35, formica: .45, falena: 0 };

// ---- un, due, tre, stella: la torta e' di Zack. Quando lui guarda, nessuno si sta muovendo
function* stella(S, chi, posto) {
  const l = uno([-1, 1]), D = { x: posto(l), h: .8, y: .10, r: .24 }; soli(S, ...chi); S.vita.dove = null; S.disegna(uno(['torta', 'ciambella', 'croissant', 'tavoletta', 'gelato']), D); yield 1.5;
  const F = (i) => l * (S.vero + .1 + i * .15), passo = .26 * S.mx; for (const [i, k] of chi.entries()) S.entra(k, F(i) - l * .35, DIETRO[k], l); yield [() => S.opera()?.stato === 'sta', 12]; const d = S.opera(); if (!d) return; d.dura = 99; const P = V(D.x, .25, D.y); yield 1.2;
  for (let giro = 0; giro < 3; giro++) {
    S.vita.fuoco = 'camera'; S.vita.prossima = 3; S.guarda(P, ...chi); yield .25; for (const [i, k] of chi.entries()) { const v = S.c(k); if (v) { v.gira = undefined; v.vai(l * Math.max(.52 + i * .16, l * v.x - passo * (1 - i * .18)), DIETRO[k], null, giro === 2); } } yield giro === 2 ? .7 : caso(1.1, 1.6);
    // si gira. Tutti fermi, ognuno guarda altrove
    S.vita.prossima = 4; S.vita.fuoco = V(S.x + (S.c(chi[0])?.x ?? l), .8, -.3); S.vita.umore = .2; yield .16; for (const [i, k] of chi.entries()) { const v = S.c(k); quieto(v); if (v) { v.gira = [0, 35, -40][i % 3]; v.fuoco = [V(v.x, 3, .5), 'cam', V(v.x - l * 3, .2, 1)][(i + giro) % 3]; if (v.fuoco === 'cam') v.fuoco = v.cam; } }
    if (giro === 1 && S.c('gabbiano')) S.c('gabbiano').aposto(4); yield caso(1.5, 2.1); }
  if (S.tel) { const v = S.c(chi[0]); S.vita.fuoco = 'camera'; S.vita.batti(true, .1); yield 1; if (v) { v.gira = undefined; S.esce(chi[0], l, true); } yield 1.6; d.dura = d.t + 2; return; }
  // l'unica che non si ferma e' quella che lavora
  S.vita.fuoco = V(S.x + (S.c(chi[0])?.x ?? l), .8, -.3); S.vita.prossima = 9; S.entra('formica', D.x + l * .17, .5, -l); yield .1; yield S.arriva('formica'); if (yield* S.carica(d, .23)) { S.vita.fuoco = 'camera'; S.guarda('formica', ...chi); const f = S.c('formica'); f.vai(l * (S.vero + .9), .5, null, false); yield 1.2; S.vita.batti(true, .1); yield [() => !S.c('formica') || Math.abs(f.x) > S.vero + .5, 9]; S.posaVia(d); }
  S.guarda('cam', ...chi); S.fai('piccione', 'ceffo', { grado: 2, lato: 1 }); S.fai('gabbiano', 'delusione', { quanto: 2.4 }); yield 2.4;
}
// ---- quello che vola, e quello che ci prova
function* scuola(S, duo) {
  soli(S, 'piccione', 'gabbiano'); const l = uno([-1, 1]); if (!duo) S.entra('gabbiano', l * .62 * S.mx, -.9, l); yield .4; yield S.inVolo('piccione', -l, .95, -.5); const p = S.c('piccione'); if (!p) return; S.guarda('piccione', 'gabbiano'); S.vita.fuoco = 'camera';
  for (const [x, h] of [[l * .5, 1.35], [-l * .55, .95], [l * .15, 1.4]]) { S.vita.fuoco = V(S.x + x * S.mx, h + .4, -.4); S.vita.prossima = 2; yield S.vola('piccione', x * S.mx, h, -.55); }
  const g = S.c('gabbiano'); if (g) { S.guarda('cam', 'gabbiano'); yield .4; g.gira = undefined; g.fuoco = null; g.prove = 0; g.campo = [-.7 * S.mx, .7 * S.mx]; g.cambia('rincorsa'); S.vita.fuoco = V(S.x + g.x, .9, g.y); S.vita.prossima = 6; yield [() => !['rincorsa', 'decolla', 'vola', 'atterra', 'cade'].includes(g.stato), 11]; quieto(g); }
  p.campo = [-.75 * S.mx, .75 * S.mx]; if (p.aria) { S.vola('piccione', l * .5 * S.mx, 9, -.55); yield 1.2; p.aria.cx = l * .5 * S.mx; p.aria.modo = 'dimentica'; p.aria.resta = 99; S.vita.fuoco = V(S.x + p.x, .5, 0); S.vita.prossima = 5; yield [() => !p.aria, 9]; } S.guarda('piccione', 'gabbiano'); yield .7; S.vita.fuoco = 'camera'; S.vita.batti(true, .2); S.fai('piccione', 'ceffo', { grado: 1, lato: l }); if (g) g.smorfia(0); yield 2.6;
}
// ---- il museo: lui fa il quadro, gli altri fanno il pubblico
function* museo(S, chi) {
  const l = uno([-1, 1]), nome = uno(['cubista', 'cesare', 'poltrona', 'cleopatra', 'danzatore', 'lampada', 'nocciolo', 'violino', 'telefono', 'bici']), D = { x: -l * .46 * S.mx, h: .9, y: -.1, r: S.tel ? .26 : .34 }; soli(S, ...chi); S.disegna(nome, D); yield 2.5; const X = { gatto: .62, piccione: -.95, tartaruga: .15 }; for (const k of chi) S.entra(k, l * X[k] * S.mx, DIETRO[k] - .1, k === 'piccione' ? -l : l);
  yield [() => S.opera()?.stato === 'sta', 14]; const d = S.opera(); if (!d) return; d.dura = 99; const P = V(D.x, .38, D.y); S.guarda(P, ...chi); yield S.arriva(chi[0]); yield .6;
  const g = S.c('gatto'); if (g) { g.gira = -l * 44; g.opera = P; g.bella = Math.random() < .35; g.durata = 2.4; g.meta = null; g.cambia('giudica'); yield 3.2; } if (S.c('tartaruga')) { S.c('tartaruga').ballo(ballo('Vogue'), true); yield 2.6; }
  S.vita.fuoco = 'camera'; S.vita.batti(true, .3); if (S.tel) { yield 1.6; d.dura = d.t + 1; return; }
  S.fai('piccione', 'ceffo', { grado: 2, lato: -l }); yield 1.2; S.entra('formica', D.x + l * .2, .42, l); yield .1; yield S.arriva('formica'); if (yield* S.carica(d, .30)) { const f = S.c('formica'); S.guarda('formica', 'gatto', 'piccione', 'tartaruga'); f.vai(-l * (S.vero + .9), .42, null, false); yield [() => Math.abs(f.x) > S.vero + .6, 9]; S.posaVia(d); } S.guarda('cam', ...chi); yield 1.2;
}
// ---- passa la processione. Poi ripassa di corsa: la inseguiva la piu' piccola di tutti
function* fuga(S) {
  const l = uno([-1, 1]), F = ['tartaruga', 'gabbiano', 'gatto', 'piccione', 'formica'], y = { tartaruga: -1.5, gabbiano: -1.4, gatto: -1.2, piccione: -1.0, formica: -.7 }; soli(S); yield Object.keys(S.A).length ? 2 : .3; for (const k of TUTTI) S.via(k); S.vita.fuoco = 'camera'; S.vita.prossima = 3; for (const k of F) { S.entra(k, -l * (S.vero * 1.25 + 1.1), y[k], l); yield k === 'gatto' ? 1.9 : 1.15; }
  S.vita.fuoco = V(S.x, .9, -1.2); S.vita.prossima = 2; yield [() => F.every((k) => { const v = S.c(k); return !v || -l * v.x > S.vero * 1.05 || v.stato !== 'cammina'; }), 9]; S.vita.fuoco = 'camera'; S.vita.batti(true, .3); yield 1.4;
  S.vita.fuoco = V(S.x - l * 2, .7, -1); S.vita.prossima = 3; for (const k of [...F].reverse()) { const v = S.c(k); if (!v) continue; v.gira = undefined; v.vai(l * (S.vero * 1.25 + 1.3), y[k], null, true); yield .28; } yield .5; S.entra('falena', l * (S.vero + .6), .1, -l); const q = () => S.c('falena'); yield [() => q() && l * q().x > S.vero * .1, 5]; S.vita.fuoco = 'camera'; S.vita.prossima = 4; S.vita.batti(true, .25); yield 2; for (const k of F) S.via(k); if (q()) { q().meta3 = V(l * .30, .95, .3); } yield 2.4; soli(S); yield 1;
}
// ---- lui mangia. Gli altri seguono il boccone
function* mangia(S, chi) {
  soli(S, ...chi); const l = uno([-1, 1]), X = { piccione: .52, gabbiano: -.62, gatto: .8 }; for (const k of chi) S.entra(k, l * X[k] * S.mx, DIETRO[k], Math.sign(l * X[k])); S.vita.voglio = uno(Object.keys(LINEE)); S.vita.disegna(); yield 2; const z = S.vita, bocca = () => V(z.x - S.x + .1, .62 + (z.op?.fase === 'mangia' ? 0 : -.15), z.y + .3); let giu = 0; S.segue.push(() => { for (const k of chi) { const v = S.c(k); if (v && !v.aria && v.stato !== 'cammina') { v.fuoco = bocca(); v.gira = -Math.sign(v.x) * 34; } } if (z.op?.fase === 'mangia' && z.op.colpo > giu) { giu = z.op.colpo; if (chi.includes('piccione')) S.fai('piccione', 'ceffo', { grado: Math.min(2, giu - 1), lato: 1 }); } });
  yield [() => z.op?.fase === 'mangia', 16]; yield [() => z.op?.fase !== 'mangia', 9]; yield .9; S.segue = []; S.guarda('cam', ...chi); S.fai('gabbiano', 'delusione', { quanto: 2 }); yield .8; for (const k of chi) if (k !== 'gabbiano') { S.volta(k, 0); } yield 1.8;
}
// ---- la tartaruga balla dietro di lui. Finche' lui non si gira
function* silenzio(S, altri) {
  soli(S, 'tartaruga', ...altri); const l = uno([-1, 1]); S.entra('tartaruga', l * .56 * S.mx, -1.5, l); if (altri.includes('piccione')) S.entra('piccione', -l * .60 * S.mx, -.4, -l); yield 1; yield S.arriva('tartaruga'); const t = S.c('tartaruga'); if (!t) return;
  for (let i = 0; i < 3; i++) { S.vita.fuoco = 'camera'; S.vita.prossima = 9; t.gira = undefined; t.ballo(undefined, true); S.guarda('tartaruga', 'piccione'); if (i) S.fai('piccione', 'perno'); yield i === 2 ? 5.5 : caso(3, 4.2); if (i === 2) break; S.vita.fuoco = V(S.x + t.x, 1.2, -1.2); yield .22; t.fermo(); t.fuoco = V(t.x, 2.6, 1); quieto(S.c('piccione')); if (S.c('piccione')) S.c('piccione').fuoco = V(9, 1, 2); yield 1.7; }
  S.vita.batti(true, .1); yield 1.2;
}
export const HERO = {
  stella: { f: (S) => stella(S, ['piccione', 'gabbiano', 'gatto'], (l) => -l * .42 * S.mx) }, scuola: { f: (S) => scuola(S) }, museo: { f: (S) => museo(S, uno([['gatto', 'piccione'], ['gatto', 'piccione', 'tartaruga']])) }, fuga: { f: fuga },
  mangia: { f: (S) => mangia(S, ['piccione', 'gabbiano', 'gatto']) }, silenzio: { f: (S) => silenzio(S, ['piccione']) }, mangia2: { f: (S) => mangia(S, ['piccione', 'gatto']) },
};
export const ALTRE = {
  stella: { titolo: 'Red light', f: (S) => stella(S, ['piccione', 'gabbiano', 'gatto'], (l) => -l * .30 * S.mx) }, scuola: { titolo: 'Flight school', f: (S) => scuola(S) }, museo: { titolo: 'Museum', f: (S) => museo(S, ['gatto', 'piccione', 'tartaruga']) }, fuga: { titolo: 'Nobody runs', f: fuga },
};
// sul telefono: Zack e un altro. Basta e avanza
export const DUO = {
  stella: { titolo: 'Red light', f: (S) => stella(S, ['gabbiano'], (l) => -l * .52 * S.mx) }, scuola: { titolo: 'Flight school', f: (S) => scuola(S, true) }, museo: { titolo: 'Museum', f: (S) => museo(S, ['gatto']) }, silenzio: { titolo: 'Quiet, please', f: (S) => silenzio(S, []) }, mangia: { titolo: 'Lunch', f: (S) => mangia(S, ['piccione']) },
};
// ================ le visite: S.host = il padrone di casa, S.c(nome) vale anche per lui
export const INCONTRI = {
  tartaruga: [
    // il piccione prova a imparare
    function* (S) { const l = uno([-1, 1]), t = S.host.v; t.ballo(ballo('Not A Chicken'), true); S.entra('piccione', l * .72 * S.mx, .15, l); yield .1; yield S.arriva('piccione'); S.volta('piccione', -l * 40); S.guarda('tartaruga', 'piccione'); yield 1.6; S.fai('piccione', 'perno'); yield 2.4; S.fai('piccione', 'statua', { lato: l }); yield 3.4; S.guarda('cam', 'piccione'); S.fai('piccione', 'ceffo', { grado: 2, lato: l }); yield 2.2; yield S.esce('piccione', l, true); },
    // il gatto: quando guarda, la musica non c'e' mai stata
    function* (S) { const l = uno([-1, 1]), t = S.host.v; S.entra('gatto', l * .80 * S.mx, -.5, l); yield .1; yield S.arriva('gatto'); for (let i = 0; i < 2; i++) { S.volta('gatto', -l * 50); S.guarda('tartaruga', 'gatto'); yield .3; t.fermo(); t.prossima = 9; t.fuoco = V(0, 3, 1); yield 1.9; S.guarda('cam', 'gatto'); S.volta('gatto', l * 60); yield .7; t.fuoco = null; t.ballo(undefined, true); yield 2.8; } yield S.esce('gatto', l, false); },
    function* (S) { const l = uno([-1, 1]); S.entra('gabbiano', l * .74 * S.mx, -.6, l); yield .1; yield S.arriva('gabbiano'); S.volta('gabbiano', -l * 30); S.guarda('tartaruga', 'gabbiano'); S.host.v.ballo(ballo('Dab. Again'), true); yield 1.6; const g = S.c('gabbiano'); g?.smorfia(2); yield 3; g?.aposto(3); yield 3.6; g?.smorfia(4); yield 2.6; yield S.esce('gabbiano', l, true); },
    // spostano anche lei. Lei non perde il tempo
    function* (S) { const t = S.host.v; yield* S.trasloco('tartaruga', .42, .5 * S.mx, -1.3, ballo('DJ No Desk')); },
  ],
  piccione: [
    function* (S) { const l = uno([-1, 1]), p = S.host.v; S.entra('gabbiano', l * .5 * S.mx, -1.5, l); yield .1; yield S.arriva('gabbiano'); S.guarda('piccione', 'gabbiano'); yield .5; p.gira = l * 28; p.fuoco = S.testa('gabbiano'); yield 1.1; const g = S.c('gabbiano'); g?.smorfia(0); yield 2; S.fai('piccione', 'ceffo', { grado: 2, lato: l }); yield 1.4; p.gira = undefined; p.fuoco = null; yield S.esce('gabbiano', l, true); },
    function* (S) { const p = S.host.v, l = uno([-1, 1]); S.entra('formica', -l * (S.vero + .9), .42, l); const f = () => S.c('formica'); S.segue.push(() => { if (f()) { p.fuoco = V(f().x, .2, .42); p.gira = Math.max(-60, Math.min(60, (f().x - p.x) * 70)); } }); yield [() => f() && Math.abs(f().x - p.x) < .16, 7]; if (f()) { quieto(f()); S.fai('formica', 'attenti'); } yield 1.6; S.fai('piccione', 'becca'); yield 1.4; if (f()) f().vai(-l * (S.vero + .6), .42, null, false); yield [() => !f() || Math.abs(f().x) > S.vero + .3, 6]; S.segue = []; S.via('formica'); p.gira = undefined; p.fuoco = null; S.fai('piccione', 'ceffo', { grado: 1, lato: l }); yield 1.6; },
    function* (S) { yield* S.trasloco('piccione', .30, .55 * S.mx); S.fai('piccione', 'ceffo', { grado: 4, lato: 1 }); yield 1.6; },
  ],
  gabbiano: [
    // atterra il piccione, gli becca la pancia, riparte. La piuma non si tocca
    function* (S) { const l = uno([-1, 1]), g = S.host.v; yield S.inVolo('piccione', l, 1.1, .35); yield S.vola('piccione', l * .55, .7, .35); yield S.posa('piccione', l * .46, .32); S.volta('piccione', -l * 74); g.fuoco = S.testa('piccione'); yield .8; S.fai('piccione', 'becca'); yield .5; quieto(g); g.cambia('rabbia'); yield 1.2; yield S.volaVia('piccione', l); g.fuoco = null; g.aposto(0); yield 3; },
    function* (S) { const g = S.host.v; g.cambia('ammira'); yield .6; yield* S.trasloco('gabbiano', .46, .6 * S.mx, -1.2); g.aposto(1); yield 2; },
    function* (S) { const l = uno([-1, 1]), g = S.host.v; S.entra('gatto', l * .72 * S.mx, -.2, l); yield .1; yield S.arriva('gatto'); g.aposto(2); const q = S.c('gatto'); if (q) { q.gira = -l * 55; q.opera = V(g.x, 1.1, .2); q.bella = false; q.durata = 2.2; q.cambia('giudica'); } yield 3.4; quieto(g); g.quanto = 2.2; g.cambia('delusione'); yield 1; yield S.esce('gatto', l, false); },
  ],
  gatto: [
    // la falena sul naso
    function* (S) { const g = S.host.v, l = uno([-1, 1]); quieto(g); S.entra('falena', l * .45, .5, l); yield .4; const q = () => S.c('falena'), naso = () => g.c.mondo('testa').add(V(l * .16 - S.x, .16, .36)); S.segue.push(() => { if (q() && q().stato === 'vola') q().meta3 = naso(); g.fuoco = q() ? V(q().x, q().alto || .6, .4) : null; }); yield 2.6; for (let i = 0; i < 2; i++) { if (!q()) return; g.bersaglio = q().pp.clone(); g.cambia('zampata'); yield .5; q()?.vv.set(l * 1.6, 1.4, 0); yield 1.9; } S.segue = []; g.fuoco = null; g.lato = l; g.cambia('spalle'); if (q()) q().meta3 = V(-l * .3, .9, .2); yield 3; yield S.esce('falena', l); },
    function* (S) { const g = S.host.v; g.cambia('squadra'); yield 1.2; yield* S.trasloco('gatto', .30, S.vero + 1.7); g.alto = 0; g.x = -(S.vero + 1.3); g.yaw = 90; g.gira = undefined; g.vai(0, 0, null, false); yield 1; yield [() => g.stato !== 'cammina', 9]; g.cambia('fissa'); yield 1.5; },
    function* (S) { const g = S.host.v, l = uno([-1, 1]); S.entra('piccione', l * .74 * S.mx, .2, l); yield .1; yield S.arriva('piccione'); S.volta('piccione', -l * 50); S.guarda('gatto', 'piccione'); g.fuoco = S.testa('piccione'); for (const q of [0, 1, 2]) { S.fai('piccione', 'ceffo', { grado: q, lato: l }); yield 1.7; } g.cambia('fissa'); yield 1.6; S.fai('piccione', 'statua', { lato: l }); yield 3.2; g.fuoco = null; yield S.esce('piccione', l, true); g.cambia('approva'); yield 1.5; },
  ],
  formica: [
    // passa un piccione. Da qui e' un condominio
    function* (S) { const f = S.host.v, l = uno([-1, 1]); S.entra('piccione', -l * (S.vero + 1), -.75, l); yield 1; quieto(f); f.cambia('attenti'); f.fuoco = V(0, .9, -.7); yield [() => { const p = S.c('piccione'); return !p || p.stato !== 'cammina'; }, 8]; S.via('piccione'); f.fuoco = null; f.cambia('inchino'); yield 1.5; },
    function* (S) { const f = S.host.v, l = uno([-1, 1]); S.entra('falena', l * .28, .1, l); yield 1.5; const q = S.c('falena'); if (!q) return; f.fuoco = V(q.x, .6, .1); f.cambia('controlla'); yield 2.4; q.meta3 = V(-l * .3, .55, .1); yield 2; f.fuoco = null; yield S.esce('falena', -l); },
  ],
  falena: [
    function* (S) { const l = uno([-1, 1]), q = S.host.v; S.entra('formica', l * .24, .1, l); yield .1; yield S.arriva('formica'); S.volta('formica', -l * 30); const f = S.c('formica'); if (f) f.fuoco = V(q.x, .5, .1); yield .8; S.fai('formica', 'inchino'); yield 1.4; q.cambia('nascosta'); yield 1.4; S.guarda('cam', 'formica'); yield 1; yield S.esce('formica', l, true); },
  ],
};
