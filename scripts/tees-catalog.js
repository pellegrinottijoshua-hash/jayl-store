// Scrive public/tees/catalogo.json, il catalogo della home 3D di jayl.store.
//
// La base (nomi, stampe, colore del cerchio) e' src/data/tees-3d.json; prezzo e
// disponibilita' arrivano SEMPRE dai dati veri, a ogni build. Cosi' in home non
// c'e' mai una maglia che la scheda non vende:
//   LISTINO → si vede;  DROP → si vede fra startsAt e endsAt (lo controlla il
//   browser, casa.js);  VAULT o prodotto tolto → non si vede.
//
// Una maglia nuova dell'admin che non e' ancora in tees-3d.json entra da sola:
// stampe leggere, posizione del disegno e colore del cerchio si ricavano qui
// dal file di stampa. Per metterla in una collezione precisa si aggiunge la sua
// voce (la stampa la build in «Aggiunte da sole») a tees-3d.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { adminProducts as prodotti } from '../src/data/admin-products.js'
import { getDrop, productState, basePriceFor, VAULT, DROP } from '../api/_lib/drop.js'
import { mainSide, sidesFor } from '../src/lib/printSides.js'
import { shortProductName } from '../src/lib/utils.js'

const qui = (p) => new URL(`../${p}`, import.meta.url)
const base = JSON.parse(readFileSync(qui('src/data/tees-3d.json'), 'utf8'))
const { current } = getDrop()

/* ── maglie nuove ── */
const hsv = (r, g, b) => { const M = Math.max(r, g, b), d = M - Math.min(r, g, b); const h = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, M ? d / M : 0, M] }
const rgb = (h, s, v) => [5, 3, 1].map((n) => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)) })
const locale = (u) => { const p = (u || '').split('/main/public/')[1] || (u?.startsWith('/') ? u.slice(1) : ''); const f = p && qui(`public/${p}`); return f && existsSync(f) ? f.pathname : null }
/** riquadro del disegno (0..1) e colore dominante del bordo, per il cerchio dietro la maglia */
async function leggiStampa(src) {
  const W = 183, H = 242, d = await sharp(src).ensureAlpha().resize(W, H, { fit: 'fill' }).raw().toBuffer()
  let x0 = W, y0 = H, x1 = 0, y1 = 0
  for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 60) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1) }
  if (x1 <= x0) return null
  const toni = Array.from({ length: 24 }, () => ({ peso: 0, c: [] })), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  for (let i = 0; i < W * H; i++) {
    if (d[i * 4 + 3] <= 60) continue
    const r = Math.hypot(((i % W) - cx) / ((x1 - x0) / 2), (((i / W) | 0) - cy) / ((y1 - y0) / 2)), c = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]], [h, s, v] = hsv(...c.map((x) => x / 255))
    if (s > .3 && v > .3 && r > .72 && r < .98) { const t = toni[Math.min(23, (h * 24) | 0)]; t.peso += s; t.c.push(c) }
  }
  const t = toni.sort((a, b) => b.peso - a.peso)[0], med = (k) => t.c.map((c) => c[k]).sort((a, b) => a - b)[t.c.length >> 1]
  let aura = '#C4A35A'
  if (t.c.length) { const [h, s, v] = hsv(med(0) / 255, med(1) / 255, med(2) / 255); aura = '#' + rgb(h, Math.min(s, .82), Math.max(v, .66)).map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('') }
  return { bbox: [x0 / W, y0 / H, x1 / W, y1 / H].map((x) => +x.toFixed(4)), aura }
}
async function nuova(p) {
  const main = mainSide(p); if (!main) return null
  const alt = main === 'back' ? 'front' : 'back', file = { [main]: locale(p.printFileUrl), [alt]: locale(p.altPrintFileUrl) }
  const lati = ['front', 'back'].filter((l) => sidesFor(p).includes(l) && file[l]); if (!lati.length || !p.colors?.length) return null
  const nome = shortProductName(p.name).replace(/^cool\s+/i, '').replace(/(^|\s)\S/g, (c) => c.toUpperCase()), n = nome.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '')
  if (!n || base.collezioni.some((c) => c.maglie.some((m) => m.n === n))) return null
  const bbox = {}, auree = {}
  mkdirSync(qui('public/tees/prints'), { recursive: true })
  for (const l of lati) {
    const s = await leggiStampa(file[l]); if (!s) return null
    bbox[l] = s.bbox; auree[l] = s.aura
    await sharp(file[l]).resize({ width: 1024 }).webp({ quality: 86, alphaQuality: 92 }).toFile(qui(`public/tees/prints/${n}-${l}.webp`).pathname)
  }
  const lato = lati.includes('back') ? 'back' : lati[0]
  return { id: p.id, n, nome, lati, lato, colore: current?.defaults?.[p.id]?.color || p.colors[0].id, aura: auree[lato], bbox, clip: false }
}
const note = new Set(base.collezioni.flatMap((c) => c.maglie.map((m) => m.id))), aggiunte = []
for (const p of prodotti) {
  if (note.has(p.id) || p.id.startsWith('zack-') || productState(p.id) === VAULT) continue
  const m = await nuova(p).catch((e) => { console.warn(`[tees-catalog] ${p.id}: ${e.message}`); return null })
  if (m) aggiunte.push(m); else console.warn(`[tees-catalog] ${p.id}: senza stampa adatta, resta fuori dalla home 3D`)
}
if (aggiunte.length) { base.collezioni[0].maglie.push(...aggiunte); console.log('[tees-catalog] Aggiunte da sole:\n' + aggiunte.map((m) => JSON.stringify(m)).join('\n')) }

/* ── catalogo ── */
const vestita = (m) => {
  const p = prodotti.find((x) => x.id === m.id), stato = productState(m.id)
  if (!p || stato === VAULT) return []
  const { id, n, nome, lati, lato, colore, aura, bbox, clip } = m
  // il video hero: la copia leggera, o quello della scheda finche' non c'e'
  const video = existsSync(qui(`public/tees/hero/${n}.mp4`)) ? `/tees/hero/${n}.mp4` : locale(p.videoUrl) ? '/' + locale(p.videoUrl).split('/public/').pop() : null
  return [{ id, n, nome, lati, lato, colore, aura, bbox, clip, hero: video, prezzo: basePriceFor(p.id, null, p), ...(stato === DROP ? { dal: current.startsAt, al: current.endsAt } : {}) }]
}
const collezioni = base.collezioni.map((c) => ({ id: c.id, nome: c.nome, maglie: c.maglie.flatMap(vestita) }))

// Le tre del momento, prima di tutte.
const tutte = collezioni.flatMap((c) => c.maglie), ora = (current?.productIds || []).flatMap((id) => tutte.filter((m) => m.id === id))
if (ora.length) collezioni.unshift({ id: 'now', nome: 'This week', maglie: ora })

// Zack: i tre capi veri (modelli 3D di zacktheduck.com), si comprano sul suo sito.
const capi = [['zack-the-duck-tee', 'tee', 'Zack Tee'], ['zack-the-duck-crewneck', 'crewneck', 'Zack Crewneck'], ['zack-the-duck-hoodie', 'hoodie', 'Zack Hoodie']].flatMap(([id, capo, nome]) => {
  const p = prodotti.find((x) => x.id === id); if (!p || productState(id) === VAULT) return []
  return [{ id, n: `zack${capo}`, nome, capo, lati: ['front'], lato: 'front', colore: 'black', aura: '#C4A35A', img: `/zack/vivo/capi/${id}.webp`, url: `https://zacktheduck.com/product/${id}`, prezzo: basePriceFor(id, null, p) }]
})
if (capi.length) {
  collezioni.push({ id: 'zack', nome: 'Zack the Duck', maglie: capi })
  // stesso modulo del mondo di Zack, col three.js di questa pagina
  writeFileSync(qui('public/tees/capo3d.js'), readFileSync(qui('src/zack-world/maglia3d.js'), 'utf8').replace("from 'three'", "from './vendor/three.module.min.js'"))
}

const piene = collezioni.filter((c) => c.maglie.length), sempre = tutte.filter((m) => !m.al).length
if (!sempre) { console.error('[tees-catalog] nessuna maglia in listino: la home 3D sarebbe vuota'); process.exit(1) }
writeFileSync(qui('public/tees/catalogo.json'), JSON.stringify({ vetrina: base.vetrina, collezioni: piene }))
console.log(`[tees-catalog] ${piene.map((c) => `${c.nome} ${c.maglie.length}`).join(', ')} (${sempre} sempre in vendita, ${tutte.filter((m) => m.hero).length} col video)`)
