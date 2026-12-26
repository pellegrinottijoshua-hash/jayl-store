// JAYL — home: (hero) -> scegli -> guardala da vicino -> la collezione sulla gruccia -> quadri.
import { creaScena, quadri, scheda, fette, corpo, prezzo, verticale, clamp, lerp, smooth, $, $$, Q, calmo } from './scena.js';
const gsap = window.gsap, cat = await (await fetch('/tees/catalogo.json')).json(), ora = Date.now();
// una maglia di un drop si vede solo mentre il drop e' aperto (dal/al li scrive scripts/tees-catalog.js)
const collezioni = cat.collezioni.map((c) => ({ ...c, maglie:c.maglie.filter((p) => (!p.dal || ora >= Date.parse(p.dal)) && (!p.al || ora < Date.parse(p.al))) })).filter((c) => c.maglie.length);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; scrollTo(0, 0);

/* ── hero ── : quando il video ci sarà basta scriverlo in catalogo.json ("hero"). Finché manca, la home si apre direttamente in 3D */
const versoFila = location.hash === '#fila', prova = /^video\/[\w-]+\.mp4$/.test(Q.get('hero') || '') ? Q.get('hero') : null, hero = versoFila ? null : prova || (verticale() ? cat.hero.telefono : cat.hero.computer || cat.hero.telefono);

/* ── collezione aperta ── */
let col = collezioni.find((c) => c.id === Q.get('c')) || collezioni.find((c) => c.maglie.some((p) => p.n === Q.get('n'))) || collezioni[0], lista = col.maglie, scelte = lista.slice(0, 5), N = lista.length;
let cur = Math.max(0, scelte.findIndex((p) => p.n === Q.get('n')));
const S = await creaScena({ primo:lista[cur], film:hero }), { E } = S, magazzino = new Map();
const appese = (c) => { if (!magazzino.has(c.id)) magazzino.set(c.id, c.maglie.map((p) => { const m = E.Maglia(); m.p = p; m.g.visible = false; m.off = { x:0, y:0 }; return m; })); return magazzino.get(c.id); };
let M = appese(col); const vesti = (i) => M[i].pronta ||= S.vesti(M[i], lista[i]);
await Promise.all([vesti(cur), document.fonts?.load('500 40px "Cormorant Garamond"').catch(() => {})]);

/* il tubo dorato della gruccia */
const T3 = E.THREE, tubo = new T3.Mesh(new T3.CylinderGeometry(.0085, .0085, 9, 20), E.oro); tubo.rotation.z = Math.PI / 2; tubo.position.y = .007; tubo.visible = false; E.scene.add(tubo);

/* ── stato ── */
S.base = S.angolo(S.lato); let lega = null, kLega = { v:0 }, trasc = 0, vTrasc = 0, mira = null, fuoco = cur, fNome = -1, tappa = -2, occupata = false, scrollV = 0, yS = scrollY, inFila = 0, tutteChieste = false, tonda = true, misure = null; const scorri = { x:0 };
const r1 = $('.r1'), r2 = $('.r2'), r3 = $('.r3'), sG = $('#guarda'), sF = $('#fila'), muro = $('.muro'), note = $$('.nota'), dischi = $('#dischi'), barra = $('#collezioni');
const scritta = (el, t, x, y, larg, max, verso, dopo) => { el.style.fontSize = corpo(t || ' ', larg, max) + 'px'; el._p = [x, y]; fette(el, t, { verso, dopo }); };
/** la scritta grande. Telefono: una riga sola sopra la maglia, niente sotto (lì ci sono i pallini). Computer: ai due lati */
function frasi(verso = 1, dopo = 0) {
  const n = lista[cur].nome, W = innerWidth, H = innerHeight;
  if (verticale()) { scritta(r1, `Cool ${n}`, .5, .125, W * .92, Math.min(W * .24, H * .12), verso, dopo); scritta(r2, '', .5, .5, W, 10, verso, 0); }
  else { const c = Math.min(corpo('Cool', W * .3, H * .26), corpo(n, W * .3, H * .26)); scritta(r1, 'Cool', .2, .47, W, c, verso, dopo); scritta(r2, n, .8, .47, W, c, -verso, dopo + .06); }
}
function pallini() { dischi.innerHTML = scelte.length > 1 ? scelte.map((p, i) => `<button data-i="${i}" style="--a:${p.aura}" aria-label="${p.nome}"></button>`).join('') : ''; }
dischi.onclick = (e) => { const b = e.target.closest('button'); if (b) cambia(+b.dataset.i); };
function banco() { const p = lista[cur]; $('#nome').textContent = p.nome; $('#prezzo').textContent = prezzo(p.prezzo); $$('button', dischi).forEach((b, i) => b.classList.toggle('on', i === cur)); S.precarica(p); latoUI(); }
function latoUI(l = S.lato) { const p = lista[cur], b = $('#lati'), uno = p.lati.length < 2; b.classList.toggle('uno', uno); $$('button', b).forEach((x) => { x.style.display = uno && x.dataset.l !== l ? 'none' : ''; x.classList.toggle('on', x.dataset.l === l); x.setAttribute('aria-pressed', x.dataset.l === l); }); b.style.setProperty('--l', l === 'back' ? '100%' : '0%'); $('#vai').href = scheda(p, l); }
$('#lati').onclick = async (e) => { const l = e.target.dataset?.l; if (!l || l === S.lato || lista[cur].lati.length < 2 || occupata || S.fase !== 'libera') return; occupata = true; latoUI(l); await S.riappendi(M[cur], l); occupata = false; };

/* ── cambio maglia ── : quella vecchia vola via, la creatura si affaccia, quella nuova arriva girando */
async function cambia(j, d) {
  if (j === cur || occupata || S.fase !== 'libera') return; occupata = true; const verso = d || (j > cur ? 1 : -1), a = M[cur], p = lista[j], pronta = vesti(j);
  S.colora(p.aura); S.creatura(p, .62); gsap.fromTo(S.alone, { k:.72 }, { k:1, duration:.9, ease:'elastic.out(1,.6)' });
  gsap.to(a.off, { x:-verso * 1.9, duration:.5, ease:'power2.in', onUpdate:() => { a.giro = (a.off.x * -1.6); }, onComplete:() => { a.g.visible = false; a.off.x = 0; a.giro = 0; if (a._l !== a.p.lato) a.pronta = S.vesti(a, a.p); } });
  a.libera = true; a.yawF = S.base; cur = j; S.lato = p.lato; frasi(verso); banco(); await Promise.all([pronta, new Promise((r) => setTimeout(r, 420))]);
  const m = M[j]; S.base = S.angolo(S.lato); S.gira = -verso * 3.4; S.vGira = 0; a.libera = false; m.azzera(); m.off.x = verso * 1.7; m.pos.set(m.off.x, 0, 0); m.g.visible = true; fuoco = cur; trasc = 0;
  gsap.to(m.off, { x:0, duration:.95, ease:'expo.out' }); setTimeout(() => { occupata = false; }, 380);
}
addEventListener('keydown', (e) => { if (inFila > .8 && /Arrow(Left|Right)/.test(e.code)) { vai(e.code === 'ArrowRight' ? 1 : -1); return; } if (scrollY > innerHeight * .5 || scelte.length < 2) return; if (e.code === 'ArrowRight') cambia((cur + 1) % scelte.length, 1); if (e.code === 'ArrowLeft') cambia((cur + scelte.length - 1) % scelte.length, -1); });

/* ── collezioni ── : i nomi sotto la gruccia. Le maglie appese scorrono via lungo il tubo e arrivano le altre */
function nomi() { barra.hidden = collezioni.length < 2; barra.innerHTML = collezioni.map((c) => `<button data-c="${c.id}" class="${c === col ? 'on' : ''}" aria-pressed="${c === col}">${c.nome}</button>`).join(''); const a = $('.on', barra); if (a) barra.scrollTo({ left:a.offsetLeft - (barra.clientWidth - a.offsetWidth) / 2, behavior:'smooth' }); }
barra.onclick = (e) => { const b = e.target.closest('button'); if (b) apri(collezioni.find((c) => c.id === b.dataset.c)); };
const lunga = () => { sF.style.height = `${175 + N * 42}svh`; };
async function apri(c) {
  if (c === col || occupata || S.fase !== 'libera') return; occupata = true; const verso = collezioni.indexOf(c) > collezioni.indexOf(col) ? 1 : -1, vecchie = M, nuove = appese(c); col = c; nomi();
  const pronte = Promise.all(nuove.slice(0, 3).concat(nuove.slice(-2)).map((m) => m.pronta ||= S.vesti(m, m.p)));
  fette(r3, '', { verso }); fNome = -2; if (!calmo) await gsap.to(scorri, { x:-verso * 3.4, duration:.55, ease:'power2.in' }); await pronte;
  vecchie.forEach((m) => { m.g.visible = false; S.spoglia(m); });
  lista = c.maglie; scelte = lista.slice(0, 5); N = lista.length; M = nuove; cur = 0; S.lato = lista[0].lato; S.base = S.angolo(S.lato); S.gira = S.vGira = 0; trasc = vTrasc = 0; mira = null; tutteChieste = false; misure = null;
  M.forEach((m) => { m.azzera(); m.off.x = m.off.y = 0; }); pallini(); banco(); frasi(verso); quadri($('#galleria'), lista); history.replaceState(null, '', `?c=${c.id}`);
  lunga(); scrollTo(0, sF.offsetTop + (sF.offsetHeight - innerHeight) * .03); fuoco = 0; fNome = -1;                // la scena è fissa: si riparte dalla prima maglia senza che la pagina si muova
  scorri.x = verso * 3.4; if (calmo) scorri.x = 0; else gsap.to(scorri, { x:0, duration:1.15, ease:'expo.out' }); setTimeout(() => { occupata = false; }, 500);
}

/* ── dito ── */
S.puoGirare = () => muro.getBoundingClientRect().top > innerHeight * .5 && (scrollY < innerHeight * .4 || inFila > .6);
S.trascina = (dx) => { if (inFila > .5) { const k = -dx / (innerWidth * (verticale() ? .36 : .16)); trasc += k; vTrasc = clamp(lerp(vTrasc, k * 60, .4), -5, 5); mira = null; return true; } return false; };
S.rilascia = () => { if (inFila < .5) S.lascia(); };

/* ── ogni fotogramma ── */
const mod = (i) => ((i % N) + N) % N, dista = (d) => tonda ? mod(d + N / 2) - N / 2 : d, argine = (f) => tonda ? f : clamp(f, 0, N - 1), calamita = (f) => { const i = Math.floor(f), u = f - i; return i + smooth(.18, .82, u); };
// sui telefoni bassi la maglia si stringe e sale: l'orlo non arriva mai sui cerchi
const misura = () => { const V = verticale(), piu = V ? clamp(.69 - (1 - $('#scelta .banco').offsetHeight / innerHeight), 0, .2) : 0; misure = { V, w:innerWidth, scelta:S.inq({ y:-.44, dist:E.distanza(.66, V ? .89 : .9, .86, V ? .54 * (1 - piu / .53) : .74), oy:V ? -.055 - piu / 2 : -.035 }), fila:S.inq({ y:-.42, dist:E.distanza(V ? .86 : 2.4, 1, .95, V ? .66 : .7), oy:V ? .012 : .055 }), vic:null };
  tonda = N * (V ? .235 : .3) / 2 + (V ? .3 : .34) > innerWidth / innerHeight * .5 * E.mPerPx(misure.fila.dist) * innerHeight + .34; };     // poche maglie: la fila ha un inizio e una fine
addEventListener('resize', () => { if (Math.abs(innerWidth - (misure?.w || 0)) > 2 || !verticale()) { misura(); frasi(); fNome = -1; } });
E.ogni((dt) => {
  if (!misure) misura(); const V = misure.V, W = innerWidth, H = innerHeight, g = S.avanza(sG), r = S.avanza(sF); if (g.entra > 0) { S.dritta(); if (!tutteChieste) { tutteChieste = true; lista.forEach((p, i) => vesti(i)); } } const sv = (scrollY - yS) / Math.max(dt, .008); yS = scrollY; scrollV = lerp(scrollV, clamp(sv, -4000, 4000), 1 - Math.exp(-dt * 10));
  if (!S.presa) { const a = -52 * S.gira - 10.5 * S.vGira; S.vGira += a * dt; S.gira += S.vGira * dt; }
  /* inquadratura */
  const m = M[cur], a0 = S.base; if (!misure.vic || misure.vicK !== m.p.n + S.lato) { misure.vic = S.daVicino(m, S.lato); misure.vicK = m.p.n + S.lato; }
  const L = misure.vic.map((t) => ({ ...t, yaw:a0 - S.angolo(S.lato) + t.yaw })); inFila = smooth(.35, 1, r.entra); let cam, yaw = a0;
  if (g.entra <= 0) cam = misure.scelta; else { const q = S.lungo(L, g.entra < 1 ? -.02 + smooth(.1, 1, g.entra) * .08 : .06 + g.p * .94, { cam:misure.scelta, yaw:a0 }, { cam:misure.fila, yaw:a0 }); cam = q.cam; yaw = q.yaw; }
  if (r.entra > 0) { const u = smooth(0, 1, r.entra); cam = S.mescola(cam, misure.fila, u); yaw = lerp(yaw, a0, u); }
  if (kLega.v > 0 && lega) { cam = S.mescola(cam, S.inq({ ...lega, yaw:0 }), kLega.v); yaw = lerp(yaw, a0 - S.angolo(S.lato) + lega.yaw, kLega.v); } Object.assign(E.cam, cam);
  /* stampa che si stacca */
  m.alza(g.entra > .5 && r.entra < .2 ? S.alzata(g.p) : 0);
  /* fila */
  const fine = tonda ? cur + N - 1 : cur <= (N - 1) / 2 ? N - 1 : 0, sf = calamita(lerp(cur, fine, clamp((r.p - .04) / (.96 - .4 / Math.max(sF.offsetHeight / H - 1, 1)))));
  if (r.entra < 1) { mira = null; vTrasc = 0; if (tonda) trasc = dista(trasc); trasc = r.entra === 0 ? 0 : trasc * Math.exp(-dt * 9); }
  else if (mira !== null) { trasc += (mira - trasc) * (1 - Math.exp(-dt * 6)); vTrasc = 0; if (Math.abs(mira - trasc) < .004) { trasc = mira; mira = null; } }
  else if (!S.presa) { trasc += vTrasc * dt; vTrasc *= Math.exp(-dt * 4); if (Math.abs(vTrasc) < 1.2 && Math.abs(trasc) > .001) trasc += (argine(Math.round(sf + trasc)) - sf - trasc) * (1 - Math.exp(-dt * 7)); }
  fuoco = sf + trasc; if (!tonda) { const f = clamp(fuoco, -.35, N - .65); if (f !== fuoco) { trasc = f - sf; fuoco = f; vTrasc = 0; } }
  const gap = V ? .235 : .3, largo = V ? .3 : .34, att = inFila > .02;
  for (let i = 0; i < N; i++) { const t = M[i]; if (t.libera) { t.pos.set(t.off.x, 0, 0); t.yaw = t.yawF + (t.giro || 0); continue; }
    if (!att) { if (i !== cur) { t.g.visible = false; continue; } t.pos.set(t.off.x, t.off.y + clamp(scrollV * -.000012, -.03, .03), 0); t.yaw = yaw + S.gira; }
    else { const di = dista(i - fuoco), s = Math.sign(di), k = Math.min(Math.abs(di), 1), dc = clamp((Math.abs(dista(i - cur)) - 1) * .1, 0, .4), e = smooth(dc, dc + .55, inFila), x = di * gap + s * k * largo + (i === cur ? 0 : s * (1 - e) * 2.6) + scorri.x; t.pos.set(x, t.off.y, (1 - k) * .1 * inFila); const b = i === cur ? yaw + S.gira : S.angolo(t.p.lato); t.yaw = b - clamp(di, -1, 1) * 1.12; const lim = W / H * .5 * E.mPerPx(E.cam.dist) * H + .45; t.g.visible = Math.abs(x) < lim && !!t.vestita; if (!t.vestita) vesti(i); }
    t.ga.rotation.y = lerp(0, Math.PI / 2 - t.yaw, inFila);
  }
  tubo.visible = inFila > .01; tubo.scale.y = smooth(.1, .8, inFila); E.luceOmbra(att ? (V ? .95 : 1.55) : .62);
  /* alone */
  const c = S.alone, fi = tonda ? mod(Math.round(fuoco)) : clamp(Math.round(fuoco), 0, N - 1), gu = smooth(.2, .9, g.entra) * (1 - inFila); c.d = V ? W * .92 : H * .66; c.x = W / 2; c.y = H * lerp(V ? .43 : .46, V ? .5 : .52, inFila); E.forzaAura(lerp(1, .38, inFila)); if (!occupata && S.fase === 'libera' && !gsap.isTweening(c)) c.k = lerp(1, 2.1, gu) * lerp(1, V ? 1.06 : 1, inFila); c.o = S.fase === 'libera' ? lerp(1, .2, gu) : 1;
  /* scritte dietro */
  const via = smooth(.05, .75, g.entra); [r1, r2].forEach((el, i) => { const [x, y] = el._p || [.5, .5]; el.style.transform = `translate(-50%, -50%) translate(${(x - .5) * W + (i ? 1 : -1) * via * W * .9}px, ${y * H}px)`; el.style.visibility = via < 1 ? 'visible' : 'hidden'; });
  r3.style.transform = `translate(-50%, -50%) translate(0, ${H * (V ? .15 : .15)}px)`;
  if (inFila > .5) { if (fNome !== -2 && fi !== fNome) { const d = dista(fi - (fNome < 0 ? fi : fNome)) || 1; fNome = fi; const p = lista[fi]; scritta(r3, p.nome, 0, 0, W * .95, H * (V ? .15 : .25), d); S.colora(p.aura); $('#fPrezzo').textContent = prezzo(p.prezzo); $('#fVai').href = scheda(p, fi === cur ? S.lato : p.lato); } S.attiva = M[fi]; }
  else { if (fNome >= 0) { fNome = -1; fette(r3, ''); S.colora(lista[cur].aura); } S.attiva = m; }
  const tp = g.entra >= 1 && r.entra < .3 ? S.tappa(g.p) : -1; if (tp !== tappa) { tappa = tp; note.forEach((n, i) => n.classList.toggle('on', i === tp)); }
  E.attivo(muro.getBoundingClientRect().top > -4);
});
addEventListener('scroll', () => { if (muro.getBoundingClientRect().top > -4) E.attivo(true); }, { passive:true });
/* tocco sulla fila: quella al centro si apre, una di lato viene al centro */
const vai = (d) => { const a = argine(Math.round(fuoco) + d); mira = a - (fuoco - trasc); };
document.addEventListener('click', (e) => { if (inFila < .8 || occupata || S.haTrascinato || !e.target.closest('#fila') || e.target.closest('a,button,.banco')) return;
  const V = verticale(), x = (e.clientX - innerWidth / 2) * E.mPerPx(E.cam.dist), gap = V ? .235 : .3, largo = V ? .3 : .34, d = Math.abs(x) < largo * .75 ? 0 : Math.sign(x) * Math.max(1, Math.round((Math.abs(x) - largo) / gap));
  if (!d) location.href = $('#fVai').href; else vai(d); });
addEventListener('pointerdown', () => { S.haTrascinato = false; }); addEventListener('pointermove', () => { if (S.presa) S.haTrascinato = true; });
/* «Collections» in testata: dritti alla gruccia, con uno stacco nero invece di scorrere tutta la pagina */
const allaFila = () => scrollTo(0, sF.offsetTop + (sF.offsetHeight - innerHeight) * .03);
$('#aFila').onclick = (e) => { e.preventDefault(); if (S.fase !== 'libera') return; gsap.timeline().to('.velo', { opacity:1, duration:calmo ? 0 : .28 }).add(allaFila).to('.velo', { opacity:0, duration:calmo ? 0 : .5 }, '+=.12'); };

/* ── si apre ── */
quadri($('#galleria'), lista); lunga(); pallini(); nomi(); banco(); S.attiva = M[cur]; const prima = M[cur];
S.apri(prima, ({ lega:l }) => {
  prima.g.visible = true; const attesa = hero || !lista[cur].clip || calmo || versoFila ? 0 : .85;          // senza hero: prima si affaccia la creatura nel cerchio, poi scende la sua maglia
  if (l) { lega = l; kLega.v = 1; gsap.to(kLega, { v:0, duration:1.25, delay:.22, ease:'power3.inOut' }); }
  else if (!calmo) { occupata = true; prima.off.y = 1.2; prima.pos.y = 1.2; gsap.to(prima.off, { y:0, duration:1.05, delay:attesa, ease:'bounce.out', onStart:() => { S.gira = -3.2; } }); setTimeout(() => { occupata = false; }, attesa * 1000 + 500); if (attesa) S.creatura(lista[cur], attesa); }
  frasi(1, l ? .55 : attesa + .1); S.alone.k = 1; if (!l) gsap.fromTo(S.alone, { k:0 }, { k:1, duration:.8, ease:'back.out(1.6)' });
  if (versoFila) allaFila();
});
/* ── carrello, iscrizione, ritorno ── */
const bag = () => { let n = 0; try { n = (JSON.parse(localStorage.getItem('jayl-cart') || '{}').state?.items || []).reduce((a, i) => a + (i.quantity || 0), 0); } catch { /* carrello illeggibile: niente numero */ } $('#bag').textContent = n ? `Bag (${n})` : 'Bag'; };
bag(); addEventListener('storage', bag);
addEventListener('pageshow', (e) => { bag(); if (e.persisted) { gsap.set('.velo', { opacity:0 }); $$('video.esce').forEach((v) => v.remove()); $$('.tela').forEach((t) => gsap.set(t, { clearProps:'transform' })); } });   // «Indietro» dalla scheda: via il velo nero
$('#posta').onsubmit = async (e) => { e.preventDefault(); const f = e.target, b = $('button', f), esito = $('#postaEsito'); b.disabled = true; esito.textContent = '';
  try { const r = await fetch('/api/capture-email', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ email:$('#email').value.trim() }) }), d = await r.json(); if (!r.ok) throw new Error(d.error); $('div', f).hidden = true; esito.textContent = "You're on the list."; }
  catch (x) { esito.textContent = x.message || 'Something went wrong. Try again.'; } b.disabled = false; };
// solo per le prove: X.avanti(secondi) fa scorrere 3D e animazioni a passo fisso
let tT = 0; window.X = { S, E, get M() { return M; }, get lista() { return lista; }, cambia, apri, collezioni, stato:() => ({ col:col.id, cur, N, tonda, fuoco:+fuoco.toFixed(2), attiva:S.attiva.p.n, lato:S.lato, occupata }), avanti:(s) => { if (!tT) { gsap.ticker.remove(gsap.updateRoot); tT = gsap.ticker.time; } E.avanti(s, (d) => { tT += d; gsap.updateRoot(tT); }); }, vai:(sel, p) => { const e = $(sel), r = e.getBoundingClientRect(); scrollTo(0, scrollY + r.top + (r.height - innerHeight) * p); } };
