// passi.js — piedi veri: ognuno sta piantato dove ha appoggiato, nel mondo, finché il corpo non lo lascia indietro. Allora si alza e va dove servirà, non dove serviva.
// Niente ritmo fisso: chi sta fermo non pedala, chi scivola di un passo ne fa uno, chi si gira sposta i piedi uno alla volta.
const st = (x, a, b) => Math.min(b, Math.max(a, x)), GR = Math.PI / 180, ang = (a) => ((a + 180) % 360 + 360) % 360 - 180;
export class Passi {
  // piedi: { nome: { x: a sinistra sua, f: in avanti, gruppo } } metri del modello, da fermo. o.fermo = quanto può restare fuori posto da fermo · o.alto = quanto si alza · o.passo(v) = mezza falcata · o.dura(v) = quanto dura un passo · o.insieme(a, b) = possono stare in aria tutti e due?
  constructor(piedi, o) { this.o = o; this.F = Object.entries(piedi).map(([n, h]) => ({ n, h, P: null, a: 0, t: null, vx: 0, vz: 0, dx: 0, df: 0, su: 0, giro: 0, dopo: 0 })); this.ultimo = 0; }
  stacca() { for (const f of this.F) { f.P = null; f.t = null; } }          // è in aria, o l'hanno spostato di peso: al ritorno riappoggia
  casa(h, x, y, c, s) { return [x + c * h.x + s * h.f, y - s * h.x + c * h.f]; }
  vive(dt, x, y, yaw) {
    const o = this.o, c = Math.cos(yaw * GR), s = Math.sin(yaw * GR); let v = 0; this.quieto = (this.quieto || 0) + dt;
    for (const f of this.F) { const [X, Y] = this.casa(f.h, x, y, c, s); if (!f.P || Math.hypot(X - f.P[0], Y - f.P[1]) > o.salto) { f.P = [X, Y]; f.a = yaw; f.t = null; f.X = X; f.Y = Y; f.vx = f.vz = 0; } const k = Math.min(1, dt * 16); f.vx += ((X - f.X) / dt - f.vx) * k; f.vz += ((Y - f.Y) / dt - f.vz) * k; f.X = X; f.Y = Y; f.v = Math.hypot(f.vx, f.vz); v = Math.max(v, f.v); }
    const L = o.passo(v), D = o.dura(v); if (v > .04) this.quieto = 0;
    // chi è in aria: la meta si aggiorna mentre il corpo va
    for (const f of this.F) { if (f.t === null) continue; f.t += dt / f.D; const t = Math.min(1, f.t), av = f.v > .02 ? Math.min(L, f.v * .5) / f.v : 0, r = (1 - t) * f.D, mx = f.X + f.vx * (r + av), my = f.Y + f.vz * (r + av), e = t * t * (3 - 2 * t); f.P = [f.da[0] + (mx - f.da[0]) * e, f.da[1] + (my - f.da[1]) * e]; f.a = f.daA + ang(yaw - f.daA) * e; f.su = Math.sin(Math.PI * t ** .85) * f.alto; f.t0 = t; if (f.t >= 1) { f.t = null; f.su = 0; f.giu = 1; } }
    // chi è rimasto più indietro parte per primo
    let q = null, m = 0; for (const f of this.F) { f.giu = Math.max(0, (f.giu || 0) - dt * 6); if (f.t !== null) continue; const e = Math.hypot(f.X - f.P[0], f.Y - f.P[1]), g = Math.abs(ang(yaw - f.a)), lim = v > .04 ? L : this.quieto > .35 ? o.fermo * .6 : o.fermo, k = Math.max(e / lim, g / (v > .04 ? 26 : 15)); if (k < 1 || k <= m) continue; if (this.F.some((z) => z !== f && z.t !== null && !(o.insieme?.(f, z, v)))) continue; m = k; q = f; }
    if (q) { const e = Math.hypot(q.X - q.P[0], q.Y - q.P[1]); q.t = 0; q.D = D; q.da = q.P.slice(); q.daA = q.a; q.alto = o.alto * st(.45 + e / o.fermo * .25, .5, 1.25); q.su = 0; }
    // nel corpo: quanto è spostato ogni piede da casa sua
    for (const f of this.F) { const a = f.P[0] - f.X, b = f.P[1] - f.Y; f.dx = c * a - s * b; f.df = s * a + c * b; f.giro = ang(f.a - yaw); }
    this.v = v; return this;
  }
  piede(n) { return this.F.find((f) => f.n === n); }
}
