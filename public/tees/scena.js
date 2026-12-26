// JAYL — la regia comune a home e pagina prodotto: video hero -> maglia, alone, scritte a fette, trascinamento, inquadrature.
import { creaMotore, fabricFor, clamp, lerp, smooth } from './motore.js';
export { fabricFor, clamp, lerp, smooth };
const gsap = window.gsap; export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const prezzo = (c) => new Intl.NumberFormat('en-GB', { style:'currency', currency:'EUR', minimumFractionDigits:c % 100 ? 2 : 0 }).format(c / 100);
export const Q = new URLSearchParams(location.search), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.has('calmo');
export const verticale = () => innerWidth / innerHeight < .85;

/* ── scritte a fette: tre strisce che scorrono in versi opposti ── */
export function fette(el, testo, { verso = 1, dopo = 0, dur = .62 } = {}) {
  const vecchia = el.querySelector('.f:last-child'); if (vecchia?.dataset.t === testo) return;
  if (vecchia) { const v = vecchia; gsap.killTweensOf(v.children); gsap.to(v.children, { xPercent:(i) => (i % 2 ? 1 : -1) * verso * 112, duration:dur * .75, ease:'power3.in', stagger:.03, onComplete:() => v.remove() }); }
  el.setAttribute('aria-label', testo); if (!testo) return;
  const f = document.createElement('span'); f.className = 'f'; f.dataset.t = testo; f.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 3; i++) { const s = document.createElement('span'); s.textContent = testo; f.append(s); }
  el.append(f); if (calmo) return;
  gsap.fromTo(f.children, { xPercent:(i) => (i % 2 ? -1 : 1) * verso * 112 }, { xPercent:0, duration:dur, ease:'expo.out', stagger:.05, delay:dopo + (vecchia ? dur * .55 : 0) });
}
/** scrive la riga più grande possibile dentro `larg` px, senza superare `max` px di corpo */
const righello = document.createElement('canvas').getContext('2d');
export function corpo(testo, larg, max, stile = '500') { righello.font = `${stile} 100px "Cormorant Garamond"`; return Math.min(max, larg / Math.max(righello.measureText(testo).width, 1) * 100); }

/** film = video d'apertura (o niente); aggancio = dove sta la stampa nell'ultimo fotogramma, se il video finisce su una maglia vista di schiena */
export async function creaScena({ primo, film:clip = null, aggancio = null }) {
  document.body.insertAdjacentHTML('afterbegin', `<div id="fondo"><div class="riga r1"></div><div class="riga r2"></div><div id="alone"><i></i><video class="cre" muted playsinline loop preload="none"></video></div><div id="film"><canvas width="18" height="32"></canvas><video muted playsinline preload="auto"></video></div><div class="riga r3"></div></div><canvas id="gl"></canvas>
    <div id="sala"><div class="barra"><i></i></div><button data-a="audio">Sound off</button><button data-a="salta">Skip</button></div>`);
  const alone = $('#alone'), cre = $('.cre'), film = $('#film'), vid = $('#film video'), amb = $('#film canvas'), sala = $('#sala');
  const S = { fase:'video', film:0, alone:{ x:0, y:0, d:0, k:0, o:1 } };
  const conVideo = !!clip && !Q.has('nointro') && !calmo;
  if (conVideo) { document.body.classList.add('in-sala'); vid.src = clip; vid.play().catch(() => {}); } else { film.remove(); sala.remove(); }
  const E = await creaMotore($('#gl')); S.E = E; E.oro.color.set('#C9A65C'); E.aura(primo.aura, true);

  /* rettangolo del video a schermo: 9:16, pieno sul telefono, colonna sul computer */
  const quadro = () => { const W = innerWidth, H = innerHeight, vw = vid.videoWidth || 720, vh = vid.videoHeight || 1292, r = vw / vh; let w, h; if (W / H < r * 1.35) { const k = Math.max(W / vw, H / vh); w = vw * k; h = vh * k; } else { h = H; w = h * r; } return { x:(W - w) / 2, y:(H - h) / 2, w, h }; };
  /* alone: segue sempre il dato in S.alone (px) */
  const posaAlone = () => { const a = S.alone, d = Math.max(a.d * a.k, 0); alone.style.width = alone.style.height = a.d + 'px'; alone.style.transform = `translate(${a.x - a.d / 2}px, ${a.y - a.d / 2}px) scale(${a.k})`; alone.style.opacity = a.o; alone.style.visibility = d > 1 ? 'visible' : 'hidden'; };
  E.ogni(posaAlone);
  S.colora = (hex) => { E.aura(hex); alone.style.setProperty('--aura', hex); document.documentElement.style.setProperty('--aura', hex); };
  S.colora(primo.aura);
  /** la creatura si affaccia nell'alone per un attimo */
  S.creatura = (p, sec = .9) => { if (calmo || !p.clip) return; cre.src = `/tees/video/${p.n}-loop.mp4`; cre.play().catch(() => {}); gsap.killTweensOf(cre); gsap.timeline().set(cre, { opacity:0, scale:1.25 }).to(cre, { opacity:1, duration:.16 }).to(cre, { scale:1, duration:sec, ease:'power2.out' }, 0).to(cre, { opacity:0, duration:.35, onComplete:() => cre.pause() }, sec); };

  /* maglie */
  const file = (p, l) => `/tees/prints/${p.n}-${l}.webp`; S.lato = primo.lato; S.base = 0;
  S.vesti = async (m, p, l = p.lato, colore = p.colore) => { m.p = p; m.colore(fabricFor(colore)); m.stampa(l, await E.carica(file(p, l))); m.vestita = true; return m; };
  S.spoglia = (m) => { if (!m.vestita) return; m.stampe(null, null); m.vestita = false; m.pronta = null; m.p.lati.forEach((l) => E.scarica(file(m.p, l))); };
  S.angolo = (l) => l === 'back' ? Math.PI : 0;
  /** Front e Back sono due maglie diverse: una sale via con la gruccia, scende l'altra. L'altro lato resta liscio */
  S.riappendi = async (m, l, meta) => {
    const tex = E.carica(file(m.p, l)); if (!calmo) await gsap.to(m.off, { y:1.2, duration:.36, ease:'power2.in' }); m.stampa(l, await tex); S.lato = l; S.base = S.angolo(l); S.gira = calmo ? 0 : 1.5; S.vGira = 0; m.azzera(); meta?.();
    if (calmo) m.off.y = 0; else gsap.to(m.off, { y:0, duration:.85, ease:'bounce.out' });
  };
  S.precarica = (p) => p.lati.forEach((l) => E.carica(file(p, l)).catch(() => {}));
  /** girata sul lato liscio: la lasci guardare, poi torna da sola sulla stampa */
  let tR = 0; S.liscia = () => Math.cos(S.base - S.angolo(S.lato)) < 0; S.dritta = () => { clearTimeout(tR); if (S.presa || !S.liscia()) return; S.base += Math.PI; S.gira -= Math.PI; };
  S.lascia = () => { const q = Math.round(S.gira / Math.PI), n = clamp(Math.round((S.gira + S.vGira * .16) / Math.PI), q - 1, q + 1); S.base += n * Math.PI; S.gira -= n * Math.PI; clearTimeout(tR); if (S.liscia()) tR = setTimeout(S.dritta, 2200); };
  /** centro della stampa sulla maglia, spazio della gruccia (metri) */
  S.stampa = (p, l) => { const b = p.bbox[l], pz = l === 'back' ? 1 : 0, cx = ((b[0] + b[2]) / 2 - .5) * E.area.w * (pz ? -1 : 1), cy = (pz ? E.area.back : E.area.front) + (b[1] + b[3]) / 2 * E.area.h, v = E.punto(cx, cy, pz); return { v, w:(b[2] - b[0]) * E.area.w / 100, h:(b[3] - b[1]) * E.area.h / 100 }; };

  /* ── dal video alla maglia ── : l'ultimo fotogramma si ferma, la maglia 3D nasce esattamente sopra la stampa, il video si chiude nell'alone */
  S.apri = async (m, arrivo) => {
    const p = m.p; if (!conVideo) { S.fase = 'libera'; arrivo({}); return; }
    const bar = $('.barra i', sala), ax = amb.getContext('2d'); let raf = 0, saltato = false;
    const tick = () => { raf = requestAnimationFrame(tick); if (vid.duration) bar.style.transform = `scaleX(${vid.currentTime / vid.duration})`; if (vid.readyState > 1 && !verticale()) ax.drawImage(vid, 0, 0, 18, 32); const r = quadro(); vid.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`; }; tick();
    await new Promise((ok) => {
      if (vid.ended) return ok(); const via = () => { saltato = vid.currentTime < vid.duration - .25; ok(); }; vid.addEventListener('ended', ok, { once:true }); vid.addEventListener('error', ok, { once:true });
      $('[data-a=salta]', sala).onclick = via; $('[data-a=audio]', sala).onclick = (e) => { vid.muted = !vid.muted; e.target.textContent = vid.muted ? 'Sound off' : 'Sound on'; vid.play(); };
      addEventListener('wheel', (e) => { if (e.deltaY > 20) via(); }, { passive:true }); addEventListener('keydown', (e) => { if (/Escape|Enter|ArrowDown|Space/.test(e.code)) via(); }); let y0 = null;
      addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive:true }); addEventListener('touchmove', (e) => { if (y0 !== null && y0 - e.touches[0].clientY > 50) via(); }, { passive:true });
      if (vid.paused) document.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) vid.play().catch(() => {}); }, { once:true });
    });
    vid.pause(); S.fase = 'passaggio'; sala.classList.add('via'); setTimeout(() => sala.remove(), 500);
    const r = quadro(), g = aggancio && !saltato && S.lato === 'back'; let lega = null;
    if (g) {                                                              // posa della maglia = posa della stampa nel video
      const [cx, cy, w, asp, rot] = aggancio, st = S.stampa(p, 'back'), giro = -Math.acos(clamp(1 / asp, .55, 1)) * .75, dist = innerHeight * st.w / (2 * Math.tan(13 * Math.PI / 180) * w * asp * r.w);
      lega = { x:0, y:st.v.y, z:0, dist, ox:(r.x + cx * r.w) / innerWidth - .5, oy:(r.y + cy * r.h) / innerHeight - .5, yaw:Math.PI + giro, rot };
    }
    S.fase = 'libera'; arrivo({ lega });
    const a = S.alone, big = Math.hypot(innerWidth, innerHeight); const c = { r:big * .62 };
    gsap.to(c, { r:0, duration:g ? 1.0 : .75, delay:g ? .28 : 0, ease:'power3.inOut', onUpdate:() => { const rr = Math.max(c.r, 0); film.style.clipPath = `circle(${rr}px at ${a.x}px ${a.y}px)`; }, onComplete:() => { cancelAnimationFrame(raf); film.remove(); document.body.classList.remove('in-sala'); document.body.classList.add('aperta'); } });
    if (g) gsap.fromTo('#gl', { opacity:0 }, { opacity:1, duration:.3 });
  };
  if (!conVideo) document.body.classList.add('aperta');

  /* ── dito e mouse ── : in orizzontale la maglia gira, il passaggio smuove il tessuto, il tocco la fa rimbalzare */
  S.gira = 0; S.vGira = 0; let giu = null, px = 0, py = 0, tP = 0; S.presa = false;
  const libero = (e) => S.fase === 'libera' && !e.target.closest('button,a,input,.muro') && S.puoGirare?.() !== false;
  addEventListener('pointerdown', (e) => { px = e.clientX; py = e.clientY; if (!libero(e)) return; giu = { x:e.clientX, y:e.clientY, t:performance.now(), mosso:0 }; });
  addEventListener('pointermove', (e) => {
    const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
    if (giu) { giu.mosso += Math.abs(dx); if (giu.mosso > 6) { S.presa = true; document.body.classList.add('presa'); if (S.trascina?.(dx) !== true) { const k = 3.6 / Math.min(innerWidth, 900); S.gira += dx * k; S.vGira = clamp(lerp(S.vGira, dx * k * 60, .4), -16, 16); } } return; }
    if (e.pointerType !== 'mouse' || !libero(e) || performance.now() - tP < 28 || !S.attiva) return; const v = Math.hypot(dx, dy); if (v < 2) return; const t = E.tocca(S.attiva, px, py); if (!t) return; tP = performance.now();
    S.attiva.spingi(t.i, new E.THREE.Vector3(dx * .5 * Math.cos(S.attiva.yaw), -dy * .15, -t.lato * v * .9).normalize(), Math.min(v, 60) * .00033);
  });
  const su = () => { if (giu && giu.mosso < 6 && performance.now() - giu.t < 300 && S.attiva && S.fase === 'libera') { const t = E.tocca(S.attiva, giu.x, giu.y); if (t) { S.attiva.spingi(t.i, t.dir.clone().normalize(), .03); S.tocco?.(); } } giu = null; if (S.presa) { S.presa = false; S.rilascia?.(); } document.body.classList.remove('presa'); };
  addEventListener('pointerup', su); addEventListener('pointercancel', su);

  /* inquadrature */
  S.inq = (o) => ({ x:0, y:-.42, z:0, dist:2.6, yaw:0, pit:0, ox:0, oy:0, ...o });
  S.mescola = (a, b, t) => { if (t <= 0) return a; if (t >= 1) return b; const o = {}; for (const k in a) o[k] = lerp(a[k], b[k], t); o.dist = Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), t)); return o; };
  S.avanza = (sez) => { const r = sez.getBoundingClientRect(), c = r.height - innerHeight; return { p:clamp(-r.top / Math.max(c, 1)), entra:clamp(1 - r.top / innerHeight), esce:clamp(1 - r.bottom / innerHeight) }; };

  /* ── guardala da vicino ── : stampa che si stacca, orlo, logo nel collo. Restituisce inquadratura, giro e alzata */
  S.daVicino = (m, lato) => {
    const V = verticale(), st = S.stampa(m.p, lato), sg = lato === 'back' ? -1 : 1, pi = S.angolo(lato), hem = E.punto(sg * -7, 69.6, lato === 'back' ? 1 : 0), col = E.punto(0, 5.2, 1), k = V ? 1 : .62;
    const Y = (v, a) => ({ x:v.x * Math.cos(a) + v.z * Math.sin(a), z:-v.x * Math.sin(a) + v.z * Math.cos(a) });
    const a1 = pi + .82, a2 = pi + .5, a3 = 0, q1 = Y(st.v, a1), q2 = Y(hem, a2), q3 = Y(col, a3), ox = V ? 0 : .13, oy = V ? -.09 : 0;
    return [ { t:.24, yaw:a1, cam:S.inq({ x:q1.x, y:st.v.y, z:q1.z, dist:E.distanza(st.w * 1.38, .88 * k, st.h * 1.4, V ? .56 : .82), ox, oy, pit:.05 }) }, { t:.56, yaw:a2, cam:S.inq({ x:q2.x, y:hem.y + .022, z:q2.z, dist:E.distanza(.105, .95 * k, .105, .7), ox, oy, pit:.14, yaw:.1 }) }, { t:.88, yaw:a3, cam:S.inq({ x:q3.x, y:col.y - .012, z:q3.z, dist:E.distanza(.19, .86 * k, .16, .5), ox, oy, pit:.34 }) } ];
  };
  S.lungo = (tappe, p, da, dopo) => {                                   // p 0..1 lungo la sezione, con una sosta su ogni tappa
    const T = [{ t:-.02, ...da }, ...tappe, { t:1.12, ...dopo }]; let i = 0; while (i < T.length - 2 && p > T[i + 1].t) i++; const a = T[i], b = T[i + 1], u = smooth(.2, .8, (p - a.t) / (b.t - a.t)); return { cam:S.mescola(a.cam, b.cam, u), yaw:lerp(a.yaw, b.yaw, u) };
  };
  S.alzata = (p) => .034 * smooth(.13, .24, p) * (1 - smooth(.33, .4, p));
  S.tappa = (p) => p < .06 ? -1 : p < .4 ? 0 : p < .72 ? 1 : p < 1.02 ? 2 : -1;
  return S;
}

/* ── quadri: le creature incorniciate. Il tocco le fa uscire dalla cornice e porta alla maglia ── */
const disegno = (p) => { const l = p.lati.includes('back') ? 'back' : 'front', b = p.bbox[l], k = .84 / Math.max(b[2] - b[0], (b[3] - b[1])); return `<img src="/tees/prints/${p.n}-${l}.webp" alt="" loading="lazy" style="transform:translate(${(.5 - (b[0] + b[2]) / 2) * k * 100}%, ${(.5 - (b[1] + b[3]) / 2) * k * 100}%) scale(${k})">`; };
/** la scheda vera dello store, gia' sul lato e sul colore giusti */
export const scheda = (p, l = p.lato) => `/product/${encodeURIComponent(p.id)}?side=${l}&color=${encodeURIComponent(p.colore)}`;
export function quadri(box, lista) {
  box._io?.disconnect();
  box.innerHTML = lista.map((p) => `<a class="quadro" href="${scheda(p)}" data-n="${p.n}" style="--aura:${p.aura}"><span class="tela${p.clip ? '' : ' piatta'}">${p.clip ? `<video src="/tees/video/${p.n}-loop.mp4" muted loop playsinline preload="none"></video>` : disegno(p)}</span><span class="targa"><b>${p.nome}</b><i>${prezzo(p.prezzo)}</i></span></a>`).join('');
  const io = new IntersectionObserver((L) => L.forEach((e) => { const v = $('video', e.target); if (v) { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); } e.target.classList.toggle('vista', e.isIntersecting); }), { threshold:.25 });
  box._io = io; $$('.quadro', box).forEach((q) => { io.observe(q);
    q.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = q.getBoundingClientRect(); q.style.setProperty('--rx', ((e.clientY - r.top) / r.height - .5) * -9 + 'deg'); q.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 11 + 'deg'); }); q.addEventListener('pointerleave', () => { q.style.setProperty('--rx', '0deg'); q.style.setProperty('--ry', '0deg'); });
    q.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || calmo) return; e.preventDefault(); const v = $('video', q), vai = () => { location.href = q.href; };
      if (!v) { gsap.timeline({ onComplete:vai }).to($('.tela', q), { scale:1.12, duration:.45, ease:'power3.in' }).to('.velo', { opacity:1, duration:.4 }, .1); return; }
      const r = v.getBoundingClientRect(), k = v.cloneNode(true); k.className = 'esce'; k.muted = true; k.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; document.body.append(k); k.currentTime = v.currentTime; k.play().catch(() => {});
      const H = innerHeight, W = innerWidth, V = verticale(), w = V ? W : H * 720 / 1292; gsap.timeline({ onComplete:vai }).to(k, { left:(W - w) / 2, top:0, width:w, height:H, duration:.7, ease:'power4.inOut' }).to('.velo', { opacity:1, duration:.5 }, .15); }); });
}
