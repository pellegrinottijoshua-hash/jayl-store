#!/usr/bin/env node
// Verifica la logica del primo schermo della home (src/lib/homeFace.js):
//
// 1. la scadenza "ends in 4d 11h" in giorni/ore, ore/minuti o minuti, e
//    niente (null) se la finestra e' chiusa o la data non si legge — mai
//    "NaN" o tempi negativi sulla home;
// 2. la riga fiducia: ★ 4.9 Etsy con la scadenza solo mentre il drop e' in
//    corso, altrimenti la spedizione gratuita;
// 3. il colore d'apertura e le miniature Front/Back dei pezzi in home: solo
//    lati che si possono comprare, solo mockup che esistono davvero.
//
// Run: node scripts/test-home-face.js

import fs from 'node:fs'
import path from 'node:path'
import { adminProducts } from '../src/data/admin-products.js'
import { drop } from '../src/data/drop.js'
import { endsInLabel, trustText, openingColor, sideLooks } from '../src/lib/homeFace.js'
import { FRONT_PRINT_AREA, BACK_PRINT_AREA } from '../src/data/mockupLibrary.js'

let failures = 0
const fail = (msg) => { failures++; console.error(`  ✗ ${msg}`) }
const eq = (got, want, what) => { if (got !== want) fail(`${what}: atteso ${JSON.stringify(want)}, uscito ${JSON.stringify(got)}`) }

const END = '2026-12-08T00:15:00Z'

// ── Scadenza ─────────────────────────────────────────────────────────────────
eq(endsInLabel(END, new Date('2026-12-03T13:15:00Z')), '4d 11h', 'piu\' di un giorno')
eq(endsInLabel(END, new Date('2026-12-07T12:55:00Z')), '11h 20m', 'meno di un giorno')
eq(endsInLabel(END, new Date('2026-12-07T23:55:00Z')), '20m', 'meno di un\'ora')
eq(endsInLabel(END, new Date('2026-12-09T00:00:00Z')), null, 'scaduto')
eq(endsInLabel('2026-12-08 00:15', new Date('2026-12-03T13:15:00Z')), null, 'data non ISO')
eq(endsInLabel(undefined, new Date('2026-12-03T13:15:00Z')), null, 'data mancante')

// ── Riga fiducia ─────────────────────────────────────────────────────────────
const now = new Date('2026-12-03T13:15:00Z')
eq(trustText({ live: true, endsAt: END, now, rating: 4.9 }), '★ 4.9 Etsy · ends in 4d 11h', 'drop in corso')
eq(trustText({ live: false, endsAt: END, now, rating: 4.9 }), '★ 4.9 Etsy · free worldwide shipping', 'drop non in corso')
eq(trustText({ live: true, endsAt: END, now: new Date('2026-12-09T00:00:00Z'), rating: 4.9 }), '★ 4.9 Etsy · free worldwide shipping', 'in corso ma scaduto')
eq(trustText({ live: true, endsAt: 'boh', now, rating: 4.9 }), '★ 4.9 Etsy · free worldwide shipping', 'endsAt illeggibile')

// ── Aree di stampa condivise con la scheda prodotto ──────────────────────────
eq(FRONT_PRINT_AREA?.width, 0.35, 'FRONT_PRINT_AREA')
eq(BACK_PRINT_AREA?.width, 0.301, 'BACK_PRINT_AREA')

// ── Colore d'apertura e miniature dei pezzi in home ──────────────────────────
const root = path.resolve(import.meta.dirname, '..')
const ids = drop.current?.productIds || []
for (const id of ids) {
  const p = adminProducts.find((x) => x.id === id)
  if (!p) { fail(`${id}: non nel catalogo`); continue }
  const color = openingColor(p, drop.current)
  if (!p.colors?.some((c) => c.id === color)) fail(`${id}: colore d'apertura "${color}" non fra i colori`)
  const looks = sideLooks(p, color)
  if (looks.length < 1 || looks.length > 2) fail(`${id}: ${looks.length} miniature`)
  for (const l of looks) {
    if (!fs.existsSync(path.join(root, 'public', l.base))) fail(`${id}: mockup ${l.base} mancante`)
    if (l.print !== `/prints/${id}/${l.side}.webp`) fail(`${id}: disegno ${l.print}`)
    if (l.area !== (l.side === 'front' ? FRONT_PRINT_AREA : BACK_PRINT_AREA)) fail(`${id}: area sbagliata per ${l.side}`)
  }
}
const sudo = 'sudowoodo-t-shirt-pok-mon-fan-art-tee-funny-pok-mon-gift'
if (ids.includes(sudo)) eq(openingColor(adminProducts.find((x) => x.id === sudo), drop.current), 'military-green', 'Sudowoodo apre in military-green')

// Default del drop che non e' fra i colori: si torna al primo.
{
  const p = { id: 'x', colors: [{ id: 'black' }, { id: 'white' }] }
  eq(openingColor(p, { defaults: { x: { color: 'gold' } } }), 'black', 'default inesistente')
  eq(openingColor(p, null), 'black', 'senza drop')
}

// Un lato solo, o nessun mockup liscio.
{
  const p = { id: 'y', variants: [{ gelatoVariantId: 'apparel_x_gpr_4-0_gildan' }], printFileUrl: 'a.png' }
  const one = sideLooks(p, 'black')
  eq(one.length, 1, 'senza altPrintFileUrl un lato solo')
  eq(one[0]?.side, 'front', 'il lato e\' quello principale')
  eq(sideLooks({ ...p, altPrintFileUrl: 'b.png' }, 'black')[0]?.side, 'front', 'il principale viene prima')
  eq(sideLooks({ ...p, altPrintFileUrl: 'b.png' }, 'black').length, 2, 'con altPrintFileUrl due lati')
  eq(sideLooks(p, 'not-a-color').length, 0, 'colore senza mockup')
}

if (failures) { console.error(`✗ home-face: ${failures} errori`); process.exit(1) }
console.log('✓ home-face: scadenza, riga fiducia e miniature ok')
