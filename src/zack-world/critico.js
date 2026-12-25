// critico.js — primo minigioco: copi una forma, Zack la traccia con te, il gatto dà il voto. Se è buona diventa vera.
import * as THREE from 'three';
import { FORME } from './tratto.js';
const LISTA = ['ciambella', 'stella', 'corona', 'pizza', 'spirale'], NOMI = { ciambella: 'a circle', stella: 'a star', corona: 'a crown', pizza: 'a slice', spirale: 'a spiral' };
const linea = (n) => n === 'pizza' ? [[-.8, .62], [-.4, .84], [0, .9], [.4, .84], [.8, .62], [0, -.95], [-.8, .62]] : FORME[n][0];
export function ricampiona(P, n = 96) { let L = 0; const S = [0]; for (let i = 1; i < P.length; i++) S.push(L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const o = []; let j = 1; for (let i = 0; i < n; i++) { const s = L * i / (n - 1); while (j < P.length - 1 && S[j] < s) j++; const f = (s - S[j - 1]) / Math.max(1e-6, S[j] - S[j - 1]); o.push([P[j - 1][0] + (P[j][0] - P[j - 1][0]) * f, P[j - 1][1] + (P[j][1] - P[j - 1][1]) * f]); } return o; }
function norma(P) { const X = P.map((p) => p[0]), Y = P.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), r = Math.max(x1 - x0, y1 - y0) / 2 || 1; return P.map(([x, y]) => [(x - (x0 + x1) / 2) / r, (y - (y0 + y1) / 2) / r]); }
// 0-9.6: nessuno prende 10. Conta la forma, non dove o quanto grande; si può cominciare da qualunque punto e in entrambi i versi
export function voto(P, nome) {
  if (P.length < 8) return 0; const T = norma(ricampiona(linea(nome))), n = T.length, U0 = norma(ricampiona(P)), chiusa = nome !== 'spirale'; let m = 9; for (const U of [U0, [...U0].reverse()]) for (let k = 0; k < (chiusa ? n : 1); k += 2) { let d = 0; for (let i = 0; i < n; i++) { const t = T[(i + k) % n]; d += Math.hypot(U[i][0] - t[0], U[i][1] - t[1]); } m = Math.min(m, d / n); }
  if (chiusa) { const a = U0[0], b = U0[n - 1]; m += .10 * Math.max(0, Math.hypot(a[0] - b[0], a[1] - b[1]) - .25); } return Math.round(Math.min(9.6, Math.max(0, 10.2 * (1 - Math.max(0, m - .025) / .44))) * 10) / 10;
}
export const svg = (n) => `<svg viewBox="-1.15 -1.15 2.3 2.3" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width=".085" stroke-linecap="round" stroke-linejoin="round" points="${linea(n).map(([x, y]) => x.toFixed(3) + ',' + (-y).toFixed(3)).join(' ')}"/></svg>`;
const DICE = [['He looked away.', 'He is asking who invited you.', 'He has seen better. From furniture.'], ['He blinked. Slowly. Not in a good way.', 'It is a shape. He will give you that.', 'Zack held the feather. This is on you.'], ['He has seen worse. Once.', 'Acceptable. He hates that.', 'He almost moved.'], ['He will deny this happened.', 'He is speechless. He is also a cat.', 'Fine.']];
const FINE = [[4, 'Consider another hobby. He did.'], [6.5, 'He will not remember you.'], [8.5, 'He told no one. That is a compliment.'], [99, 'He is pretending to be asleep. You won.']];
export class Critico {
  constructor(palco, disegni, ui) { Object.assign(this, { palco, disegni, ui }); this.attivo = false; this.voti = []; }
  posto() { const s = this.palco.stretto; return s ? [.42, -1.0] : [this.palco.mx * .56, -.45]; }
  async entra() { const [x, y] = this.posto(); const v = await this.palco.entra('gatto', x, y, 1); if (v) { v.dice = null; this.siedi = 0; } }
  inizia() { this.attivo = true; this.voti = []; this.L = [...LISTA].sort(() => Math.random() - .5).slice(0, 3); this.giro(); }
  giro() { this.ora = this.L[this.voti.length]; this.pronto = true; this.ui.giro(this.voti.length + 1, this.ora, NOMI[this.ora]); }
  ferma() { this.attivo = false; this.pronto = false; this.poi = null; }
  fra(s, f) { this.poi = [s, f]; }
  vive(dt) { if (this.poi && (this.poi[0] -= dt) < 0) { const f = this.poi[1]; this.poi = null; f(); } }
  // P = punti nel mondo
  segno(P) {
    if (!this.attivo || !this.pronto || P.length < 6) return; this.pronto = false; const q = P.map((p) => [p.x, p.y]), v = voto(q, this.ora), g = this.palco.c('gatto'), k = v < 4 ? 0 : v < 6.5 ? 1 : v < 8.3 ? 2 : 3, X = q.map((p) => p[0]), Y = q.map((p) => p[1]), c = new THREE.Vector3((Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2, P[0].z), r = Math.min(.26, Math.max(.12, (Math.max(...X) - Math.min(...X)) / 2));
    if (g) { g.gira = -34; g.opera = c.clone().setX(c.x - this.palco.x); g.bella = k === 3; g.durata = 1.7; g.meta = null; g.cambia('giudica'); }
    this.fra(2.3, () => { this.voti.push(v); this.ui.voto(v, DICE[k][Math.floor(Math.random() * 3)]); if (g) { g.gira = undefined; if (k === 0) { g.lato = -1; g.cambia('spalle'); } else if (k === 3) g.cambia('approva'); }
      if (k >= 2) { const d = this.disegni.nuovo(FORME[this.ora], c, r); d.u = 1; d.nome = this.ora; d.righe.forEach((m) => { m.visible = false; }); d.dura = 9; d.riempi(); }
      this.fra(3.4, () => { if (this.voti.length < 3) this.giro(); else { const m = this.voti.reduce((a, b) => a + b) / 3; this.attivo = false; this.ui.fine(Math.round(m * 10) / 10, FINE.find(([x]) => m < x)[1]); } }); });
  }
}
