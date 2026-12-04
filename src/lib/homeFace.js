// Il primo schermo della home: la scadenza dei pezzi nuovi, la riga di
// fiducia sotto il prezzo e le miniature Front/Back di ogni pezzo.
//
// Solo logica pura, senza import "@/": gira anche in Node
// (scripts/test-home-face.js) oltre che nel sito.

import { sidesFor, mainSide } from './printSides.js'
import { plainMockup, FRONT_PRINT_AREA, BACK_PRINT_AREA } from '../data/mockupLibrary.js'

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/

/**
 * Quanto manca a `endsAt`: "4d 11h", "11h 20m" o "20m", per difetto.
 * null se e' gia' passato o la data non e' ISO (Safari non legge
 * "2026-12-08 00:15": in un browser darebbe NaN, in un altro una data).
 */
export function endsInLabel(endsAt, now) {
  if (typeof endsAt !== 'string' || !ISO.test(endsAt)) return null
  const ms = Date.parse(endsAt) - now.getTime()
  if (!(ms > 0)) return null
  const min = Math.floor(ms / 60000)
  const d = Math.floor(min / 1440)
  const h = Math.floor((min % 1440) / 60)
  const m = min % 60
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

/** La riga sotto il prezzo: la scadenza mentre i pezzi sono in vendita, se no la spedizione. */
export function trustText({ live, endsAt, now, rating }) {
  const left = live ? endsInLabel(endsAt, now) : null
  return `★ ${rating} Etsy · ${left ? `ends in ${left}` : 'free worldwide shipping'}`
}

/** Il colore con cui il pezzo si apre: quello scelto per il drop, se esiste, altrimenti il primo. */
export function openingColor(product, current) {
  const colors = product?.colors || []
  const wanted = current?.defaults?.[product?.id]?.color
  if (wanted && colors.some((c) => c.id === wanted)) return wanted
  return colors[0]?.id ?? null
}

/**
 * Le miniature Front/Back: un mockup liscio del colore con il disegno nella
 * sua area. Solo i lati che si possono comprare in quel colore, il
 * principale per primo; un lato senza mockup liscio resta fuori.
 */
export function sideLooks(product, colorId) {
  const main = mainSide(product)
  const sides = sidesFor(product, colorId).sort((a, b) => (a === main ? -1 : b === main ? 1 : 0))
  return sides
    .map((side) => ({
      side,
      base: plainMockup(colorId, side),
      print: `/prints/${product.id}/${side}.webp`,
      area: side === 'front' ? FRONT_PRINT_AREA : BACK_PRINT_AREA,
    }))
    .filter((l) => l.base)
}
