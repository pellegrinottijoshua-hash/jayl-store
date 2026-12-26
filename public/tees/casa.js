// JAYL — home: le tre in vetrina -> il video di quella scelta -> le collezioni sulla gruccia -> quadri.
import { creaScena, quadri, scheda, disegno, fette, corpo, prezzo, verticale, clamp, lerp, smooth, $, $$, Q, calmo } from './scena.js';
const gsap = window.gsap, cat = await (await fetch('/tees/catalogo.json')).json(), ora = Date.now();
// una maglia di un drop si vede solo mentre il drop e' aperto (dal/al li scrive scripts/tees-catalog.js)
const collezioni = cat.collezioni.map((c) => ({ ...c, maglie:c.maglie.filter((p) => (!p.dal || ora >= Date.parse(p.dal)) && (!p.al || ora < Date.parse(p.al))) })).filter((c) => c.maglie.length);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; scrollTo(0, 0);

const versoFila = location.hash === '#fila', tutte = collezioni.flatMap((c) => c.maglie).filter((p, i, a) => !p.url && a.findIndex((x) => x.n === p.n) === i);

/* ── vetrina ── : i bestseller fissi (vetrina in tees-3d.json) piu' una terza che cambia ogni giorno, fra tutte quelle col video */
const conFilm = tutte.filter((p) => p.hero), fisse = cat.vetrina.map((n) => tutte.find((p) => p.n === n)).filter(Boolean), altre = (conFilm.length > 3 ? conFilm : tutte).filter((p) => !fisse.includes(p));
const scelte = [...fisse]; { const g = Math.floor(ora / 864e5); while (scelte.length < 3 && altre.length) scelte.push(...altre.splice((g * 7) % altre.length, 1)); const q = tutte.find((p) => p.n === Q.get('n')); if (q) { const i = scelte.indexOf(q); if (i >= 0) scelte.splice(i, 1); scelte.unshift(q); scelte.length = Math.min(scelte.length, 3); } }

/* ── collezione sulla gruccia ── */
let col = collezioni.find((c) => c.id === Q.get('c')) || collezioni[0], lista = col.maglie, N = lista.length, cur = 0;
const S = await creaScena({ primo:scelte[0] }), { E } = S, magazzino = new Map();
const appendi = (p) => { const m = p.capo ? capoZack(p) : E.Maglia(); m.p = p; m.g.visible = false; m.off = { x:0, y:0 }; return m; };
const appese = (c) => { if (!magazzino.has(c.id)) magazzino.set(c.id, c.maglie.map(appendi)); return magazzino.get(c.id); };
const veste = (m) => m.pronta ||= m.p.capo ? m.cuci() : S.vesti(m, m.p);
/** un capo di Zack (modelli e stoffa di zacktheduck.com) che si comporta come le altre maglie appese */
function capoZack(p) {
  const T = E.THREE, m = { g:new T.Group(), ga:new T.Group(), corpo:new T.Object3D(), pos:new T.Vector3(), yaw:0, vestita:false, t:Math.random() * 5, azzera() {}, passo() {}, spingi() { m.t = 4.2; },
    async cuci() { const { Capo3D, forma } = await import('./capo3d.js'); m.capo = new Capo3D(E.renderer, await forma(p.capo), E.oro); m.capo.g.scale.setScalar(1); m.capo.lato(true); m.corpo = m.capo.corpo; m.ga = m.capo.ap.children[1]; m.g.add(m.capo.g); m.vestita = true; },
    mostra(a, dt) { if (!m.capo) return; m.g.position.copy(m.pos); m.g.rotation.y = m.yaw; m.capo.vive(dt, m.pos.x, m.pos.y, m.pos.z, m.yaw, 0, 1, 1); m.t = (m.t + dt) % 4.6; m.capo.occhi(0, 0, m.t > 4.2 ? Math.sin((m.t - 4.2) / .4 * Math.PI) : 0); } };
  E.scene.add(m.g); E.maglie.push(m); return m;
}
const MV = scelte.map(appendi); let M = appese(col);
await Promise.all([veste(MV[cur]), document.fonts?.load('500 40px "Cormorant Garamond"').catch(() => {})]);

/* il tubo dorato della gruccia */
const T3 = E.THREE, tubo = new T3.Mesh(new T3.CylinderGeometry(.0085, .0085, 9, 20), E.oro); tubo.rotation.z = Math.PI / 2; tubo.position.y = .007; tubo.visible = false; E.scene.add(tubo);

/* ── stato ── */
S.base = S.angolo(S.lato); let trasc = 0, vTrasc = 0, mira = null, fuoco = 0, fNome = -1, occupata = false, scrollV = 0, yS = scrollY, liscio = scrollY, inFila = 0, tonda = true, misure = null, geo = null, mossoA = 0, toccata = calmo, fermaDa = 0; const scorri = { x:0 };
const r1 = $('.r1'), r2 = $('.r2'), r3 = $('.r3'), sG = $('#guarda'), sF = $('#fila'), muro = $('.muro'), dischi = $('#dischi'), barra = $('#collezioni');
const scritta = (el, t, x, y, larg, max, verso, dopo) => { el.style.fontSize = corpo(t || ' ', larg, max) + 'px'; el._p = [x, y]; fette(el, t, { verso, dopo }); };
/** la scritta grande. Telefono: una riga sola sopra la maglia, niente sotto (lì ci sono i pallini). Computer: ai due lati */
function frasi(verso = 1, dopo = 0) {
  const n = scelte[cur].nome, W = innerWidth, H = innerHeight;
  if (verticale()) { scritta(r1, `Cool ${n}`, .5, .125, W * .92, Math.min(W * .24, H * .12), verso, dopo); scritta(r2, '', .5, .5, W, 10, verso, 0); }
  else { const c = Math.min(corpo('Cool', W * .3, H * .26), corpo(n, W * .3, H * .26)); scritta(r1, 'Cool', .2, .47, W, c, verso, dopo); scritta(r2, n, .8, .47, W, c, -verso, dopo + .06); }
}
function pallini() { dischi.innerHTML = scelte.length > 1 ? scelte.map((p, i) => `<button data-i="${i}" style="--a:${p.aura}" aria-label="${p.nome}"></button>`).join('') : ''; }
dischi.onclick = (e) => { const b = e.target.closest('button'); toccata = true; if (b) cambia(+b.dataset.i); };
function banco() { const p = scelte[cur]; $('#nome').textContent = p.nome; $('#prezzo').textContent = prezzo(p.prezzo); $$('button', dischi).forEach((b, i) => b.classList.toggle('on', i === cur)); S.precarica(p); latoUI(); pellicola(p); }
function latoUI(l = S.lato) { const p = scelte[cur], b = $('#lati'), uno = p.lati.length < 2; b.classList.toggle('uno', uno); $$('button', b).forEach((x) => { x.style.display = uno && x.dataset.l !== l ? 'none' : ''; x.classList.toggle('on', x.dataset.l === l); x.setAttribute('aria-pressed', x.dataset.l === l); }); b.style.setProperty('--l', l === 'back' ? '100%' : '0%'); $('#vai').href = scheda(p, l); }
$('#lati').onclick = async (e) => { const l = e.target.dataset?.l; if (!l || l === S.lato || scelte[cur].lati.length < 2 || occupata || S.fase !== 'libera') return; occupata = true; latoUI(l); await S.riappendi(MV[cur], l); occupata = false; };

/* ── il video hero della maglia scelta ── : parte quando si vede, senza video resta il disegno */
let visto = false; function pellicola(p) { const b = $('#film2'); $('#filmNome').textContent = p.nome; $('#filmVai').href = scheda(p); if (b.dataset.n === p.n) return; b.dataset.n = p.n; b.innerHTML = p.hero ? `<video src="${p.hero}#t=${calmo ? 2.8 : .001}" muted loop playsinline preload="metadata"></video>` : `<span class="tela piatta" style="--aura:${p.aura}">${disegno(p)}</span>`; suona(); }
const suona = () => { const v = $('#film2 video'); if (!v || calmo) return; if (visto) v.play().catch(() => {}); else v.pause(); };
new IntersectionObserver((L) => { visto = L.at(-1).isIntersecting; suona(); }, { threshold:.18 }).observe(sG);

/* ── cambio maglia ── : quella vecchia vola via, la creatura si affaccia, quella nuova arriva girando */
async function cambia(j, d) {
  if (j === cur || occupata || S.fase !== 'libera') return; occupata = true; const verso = d || (j > cur ? 1 : -1), a = MV[cur], p = scelte[j], pronta = veste(MV[j]);
  S.colora(p.aura); S.creatura(p, .62); gsap.fromTo(S.alone, { k:.72 }, { k:1, duration:.9, ease:'elastic.out(1,.6)' });
  gsap.to(a.off, { x:-verso * 1.9, duration:.5, ease:'power2.in', onUpdate:() => { a.giro = (a.off.x * -1.6); }, onComplete:() => { a.g.visible = false; a.off.x = 0; a.giro = 0; if (a._l !== a.p.lato) a.pronta = S.vesti(a, a.p); } });
  a.libera = true; a.yawF = S.base; cur = j; S.lato = p.lato; frasi(verso); banco(); await Promise.all([pronta, new Promise((r) => setTimeout(r, 420))]);
  const m = MV[j]; S.base = S.angolo(S.lato); S.gira = -verso * 3.4; S.vGira = 0; a.libera = false; m.azzera(); m.off.x = verso * 1.7; m.pos.set(m.off.x, 0, 0); m.g.visible = inFila < .5;
  gsap.to(m.off, { x:0, duration:.95, ease:'expo.out' }); setTimeout(() => { occupata = false; }, 380);
}
/* la vetrina gira da sola finche' nessuno la tocca; col mouse sui bottoni aspetta */
let sopra = false; $('#scelta .banco').addEventListener('pointerenter', () => { sopra = true; }); $('#scelta .banco').addEventListener('pointerleave', () => { sopra = false; });
addEventListener('pointerdown', () => { if (scrollY < innerHeight * .5) toccata = true; });
addEventListener('keydown', (e) => { if (inFila > .8 && /Arrow(Left|Right)/.test(e.code)) { vai(e.code === 'ArrowRight' ? 1 : -1); return; } if (scrollY > innerHeight * .5 || scelte.length < 2) return; toccata = true; if (e.code === 'ArrowRight') cambia((cur + 1) % scelte.length, 1); if (e.code === 'ArrowLeft') cambia((cur + scelte.length - 1) % scelte.length, -1); });

/* ── collezioni ── : i nomi sotto la gruccia. Le maglie appese scorrono via lungo il tubo e arrivano le altre */
function nomi() { barra.hidden = collezioni.length < 2; barra.innerHTML = collezioni.map((c) => `<button data-c="${c.id}" class="${c === col ? 'on' : ''}" aria-pressed="${c === col}">${c.nome}</button>`).join(''); const a = $('.on', barra); if (a) barra.scrollTo({ left:a.offsetLeft - (barra.clientWidth - a.offsetWidth) / 2, behavior:'smooth' }); }
barra.onclick = (e) => { const b = e.target.closest('button'); if (b) apri(collezioni.find((c) => c.id === b.dataset.c)); };
const lunga = () => { sF.style.height = `${100 + clamp(N * 16, 60, 200)}svh`; geo = null; };
async function apri(c) {
  if (c === col || occupata || S.fase !== 'libera') return; occupata = true; const verso = collezioni.indexOf(c) > collezioni.indexOf(col) ? 1 : -1, vecchie = M, nuove = appese(c); col = c; nomi();
  const pronte = Promise.all(nuove.slice(0, 3).concat(nuove.slice(-2)).map((m) => veste(m)));
  fette(r3, '', { verso }); fNome = -2; if (!calmo) await gsap.to(scorri, { x:-verso * 3.4, duration:.55, ease:'power2.in' }); await pronte;
  vecchie.forEach((m) => { m.g.visible = false; if (!m.p.capo && !scelte.some((p) => p.n === m.p.n) && !c.maglie.some((p) => p.n === m.p.n)) S.spoglia(m); });
  lista = c.maglie; N = lista.length; M = nuove; trasc = vTrasc = 0; mira = null; misure = null;
  M.forEach((m) => { m.azzera(); m.off.x = m.off.y = 0; }); quadri($('#galleria'), lista); history.replaceState(null, '', `?c=${c.id}`);
  lunga(); allaFila(); fuoco = 0; fNome = -1;                // la scena è fissa: si riparte dalla prima maglia senza che la pagina si muova
  scorri.x = verso * 3.4; if (calmo) scorri.x = 0; else gsap.to(scorri, { x:0, duration:1.15, ease:'expo.out' }); setTimeout(() => { occupata = false; }, 500);
}

/* ── dito ── */
S.puoGirare = () => scrollY < innerHeight * .4 || (inFila > .5 && scrollY > sF.offsetTop - innerHeight * .4 && muro.getBoundingClientRect().top > innerHeight * .5);
S.trascina = (dx) => { if (inFila > .5) { const k = -dx / (innerWidth * (verticale() ? .36 : .16)); trasc += k; vTrasc = clamp(lerp(vTrasc, k * 60, .4), -7, 7); mira = null; return true; } return false; };
S.rilascia = () => { if (inFila < .5) S.lascia(); };

/* ── ogni fotogramma ── */
const mod = (i) => ((i % N) + N) % N, dista = (d) => tonda ? mod(d + N / 2) - N / 2 : d, argine = (f) => tonda ? f : clamp(f, 0, N - 1);
// sui telefoni bassi la maglia si stringe e sale: l'orlo non arriva mai sui cerchi
const misura = () => { const V = verticale(), piu = V ? clamp(.69 - (1 - $('#scelta .banco').offsetHeight / innerHeight), 0, .2) : 0; misure = { V, w:innerWidth, scelta:S.inq({ y:-.44, dist:E.distanza(.66, V ? .89 : .9, .86, V ? .54 * (1 - piu / .53) : .74), oy:V ? -.055 - piu / 2 : -.035 }), fila:S.inq({ y:-.42, dist:E.distanza(V ? .86 : 2.4, 1, .95, V ? .66 : .7), oy:V ? .012 : .055 }) };
  tonda = N * (V ? .235 : .3) / 2 + (V ? .3 : .34) > innerWidth / innerHeight * .5 * E.mPerPx(misure.fila.dist) * innerHeight + .34; };     // poche maglie: la fila ha un inizio e una fine
addEventListener('resize', () => { geo = null; if (Math.abs(innerWidth - (misure?.w || 0)) > 2 || !verticale()) { misura(); frasi(); fNome = -1; } });
// posizioni in pagina, lette una volta sola: chiederle a ogni fotogramma costringeva il browser a ricalcolare tutto
const leggi = () => { const h = sG.querySelector('.fermo').offsetHeight || innerHeight; geo = { h, g:sG.offsetTop, gh:sG.offsetHeight, f:sF.offsetTop, fh:sF.offsetHeight, m:muro.offsetTop }; };
E.ogni((dt) => {
  if (!misure) misura(); if (!geo) leggi(); const V = misure.V, W = innerWidth, H = E.H, y = scrollY;
  /* la rotella va a gradini: la scena la insegue morbida. Sul telefono lo scorrimento e' gia' continuo e l'inseguimento e' piu' stretto */
  if (Math.abs(y - liscio) > H * 1.6) liscio = y; else liscio += (y - liscio) * (1 - Math.exp(-dt * (V ? 20 : 11)));
  const sv = (y - yS) / Math.max(dt, .008); yS = y; scrollV = lerp(scrollV, clamp(sv, -4000, 4000), 1 - Math.exp(-dt * 10));
  if (!S.presa) { const a = -52 * S.gira - 10.5 * S.vGira; S.vGira += a * dt; S.gira += S.vGira * dt; }
  /* vetrina o gruccia: si cambia mentre il video copre tutto lo schermo */
  const era = inFila; inFila = y > geo.g + (geo.gh - geo.h) / 2 ? 1 : 0; const att = inFila > .5; Object.assign(E.cam, att ? misure.fila : misure.scelta);
  if (era !== inFila) { if (att) MV.forEach((m) => { m.g.visible = false; }); else { S.dritta(); M.forEach((m) => { m.g.visible = false; }); if (!occupata) MV[cur].off.x = 0; MV[cur].g.visible = true; } }
  if (!att && !toccata && !sopra && !occupata && S.fase === 'libera' && y < H * .1 && scelte.length > 1) { fermaDa += dt; if (fermaDa > 2.5) veste(MV[(cur + 1) % scelte.length]); if (fermaDa > 5.5) { fermaDa = 0; cambia((cur + 1) % scelte.length, 1); } } else fermaDa = 0;
  MV.forEach((t, i) => { if (att) return; if (t.libera) { t.pos.set(t.off.x, 0, 0); t.yaw = t.yawF + (t.giro || 0); return; } if (i !== cur) { t.g.visible = false; return; } t.pos.set(t.off.x, t.off.y + clamp(scrollV * -.000012, -.03, .03), 0); t.yaw = S.base + S.gira; t.ga.rotation.y = 0; });
  /* fila: lo scorrimento la porta avanti senza tacche; quando ci si ferma la maglia piu' vicina viene al centro */
  const sf = (N - 1) * clamp((liscio - geo.f) / Math.max(geo.fh - geo.h * 1.25, 1));
  if (mira !== null) { trasc += (mira - trasc) * (1 - Math.exp(-dt * 7)); vTrasc = 0; if (Math.abs(mira - trasc) < .004) { trasc = mira; mira = null; } }
  else if (!S.presa) { trasc += vTrasc * dt; vTrasc *= Math.exp(-dt * 3.2); if (Math.abs(vTrasc) < 1.2 && Math.abs(scrollV) < 30) trasc += (argine(Math.round(sf + trasc)) - sf - trasc) * (1 - Math.exp(-dt * 6)); }
  fuoco = sf + trasc; if (!tonda) { const f = clamp(fuoco, -.35, N - .65); if (f !== fuoco) { trasc = f - sf; fuoco = f; vTrasc = 0; } }
  const gap = V ? .235 : .3, largo = V ? .3 : .34, lim = W / H * .5 * E.mPerPx(misure.fila.dist) * H + .45, vicino = y > geo.g - H * .6;
  for (let i = 0; i < N; i++) { const t = M[i], di = dista(i - fuoco), s = Math.sign(di), k = Math.min(Math.abs(di), 1), x = di * gap + s * k * largo + scorri.x;
    if (vicino && !t.pronta && Math.abs(di * gap + s * k * largo) < lim + gap * 2) veste(t);                      // si vestono poco prima di entrare, non tutte insieme
    if (!att) continue; t.pos.set(x, t.off.y, (1 - k) * .1); t.yaw = S.angolo(t.p.lato) - clamp(di, -1, 1) * 1.12; t.g.visible = Math.abs(x) < lim && !!t.vestita; t.ga.rotation.y = Math.PI / 2 - t.yaw; }
  tubo.visible = att; E.luceOmbra(att ? (V ? .95 : 1.55) : .62);
  /* alone */
  const c = S.alone, fi = tonda ? mod(Math.round(fuoco)) : clamp(Math.round(fuoco), 0, N - 1); c.d = V ? W * .92 : H * .66; c.x = W / 2; c.y = H * (att ? (V ? .5 : .52) : (V ? .43 : .46)); E.forzaAura(att ? .38 : 1); if (era !== inFila) { gsap.killTweensOf(c); c.k = att && V ? 1.06 : 1; }
  /* scritte dietro */
  if (r1._p && (r1._a !== att || r1._w !== W || r1._q !== r1._p)) { r1._a = att; r1._w = W; r1._q = r1._p; [r1, r2].forEach((el) => { const [x, yy] = el._p; el.style.transform = `translate(-50%, -50%) translate(${(x - .5) * W}px, ${yy * H}px)`; el.style.visibility = att ? 'hidden' : 'visible'; }); r3.style.transform = `translate(-50%, -50%) translate(0, ${H * .15}px)`; }
  if (inFila > .5) { if (fNome !== -2 && fi !== fNome) { const d = dista(fi - (fNome < 0 ? fi : fNome)) || 1; fNome = fi; const p = lista[fi]; scritta(r3, p.nome, 0, 0, W * .95, H * (V ? .15 : .25), d); S.colora(p.aura); $('#fPrezzo').textContent = prezzo(p.prezzo); $('#fVai').href = scheda(p); $('#fVai').textContent = p.url ? 'See it at Zack’s' : 'See this tee'; } S.attiva = M[fi]; }
  else { if (fNome >= 0) { fNome = -1; fette(r3, ''); S.colora(scelte[cur].aura); } S.attiva = MV[cur]; }
  // coperta dal video o dai quadri: il 3D si ferma e lascia respirare il telefono
  E.attivo(y < geo.m + 4 && !(y > geo.g + 2 && y < geo.g + geo.gh - geo.h - 2 && performance.now() - mossoA > 900));
});
addEventListener('scroll', () => { mossoA = performance.now(); if (!geo || scrollY < geo.m + 4) E.attivo(true); }, { passive:true });
/* tocco sulla fila: quella al centro si apre, una di lato viene al centro */
const vai = (d) => { const a = argine(Math.round(fuoco) + d); mira = a - (fuoco - trasc); };
document.addEventListener('click', (e) => { if (inFila < .8 || occupata || S.haTrascinato || !e.target.closest('#fila') || e.target.closest('a,button,.banco')) return;
  const V = verticale(), x = (e.clientX - innerWidth / 2) * E.mPerPx(E.cam.dist), gap = V ? .235 : .3, largo = V ? .3 : .34, d = Math.abs(x) < largo * .75 ? 0 : Math.sign(x) * Math.max(1, Math.round((Math.abs(x) - largo) / gap));
  if (!d) location.href = $('#fVai').href; else vai(d); });
addEventListener('pointerdown', () => { S.haTrascinato = false; }); addEventListener('pointermove', () => { if (S.presa) S.haTrascinato = true; });
/* «Collections» in testata: dritti alla gruccia, con uno stacco nero invece di scorrere tutta la pagina */
const allaFila = () => { scrollTo(0, sF.offsetTop + 2); liscio = yS = scrollY; geo = null; };
$('#aFila').onclick = (e) => { e.preventDefault(); if (S.fase !== 'libera') return; gsap.timeline().to('.velo', { opacity:1, duration:calmo ? 0 : .28 }).add(allaFila).to('.velo', { opacity:0, duration:calmo ? 0 : .5 }, '+=.12'); };

/* ── si apre ── */
quadri($('#galleria'), lista); lunga(); pallini(); nomi(); banco(); S.attiva = MV[cur]; const prima = MV[cur];
S.apri(prima, () => {
  prima.g.visible = !versoFila; const attesa = !scelte[cur].clip || calmo || versoFila ? 0 : .85;          // prima si affaccia la creatura nel cerchio, poi scende la sua maglia
  if (!calmo) { occupata = true; prima.off.y = 1.2; prima.pos.y = 1.2; gsap.to(prima.off, { y:0, duration:1.05, delay:attesa, ease:'bounce.out', onStart:() => { S.gira = -3.2; } }); setTimeout(() => { occupata = false; }, attesa * 1000 + 500); if (attesa) S.creatura(scelte[cur], attesa); }
  frasi(1, attesa + .1); S.alone.k = 1; if (!versoFila) gsap.fromTo(S.alone, { k:0 }, { k:1, duration:.8, ease:'back.out(1.6)' });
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
let tT = 0; window.X = { S, E, get M() { return M; }, get lista() { return lista; }, MV, scelte, cambia, apri, collezioni, stato:() => ({ col:col.id, cur, N, tonda, fuoco:+fuoco.toFixed(2), inFila, vetrina:scelte.map((p) => p.n), attiva:S.attiva.p.n, lato:S.lato, occupata }), avanti:(s) => { if (!tT) { gsap.ticker.remove(gsap.updateRoot); tT = gsap.ticker.time; } E.avanti(s, (d) => { tT += d; gsap.updateRoot(tT); }); }, vai:(sel, p) => { const e = $(sel), r = e.getBoundingClientRect(); scrollTo(0, scrollY + r.top + (r.height - innerHeight) * p); } };
