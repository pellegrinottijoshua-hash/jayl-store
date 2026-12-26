// Scrive public/tees/catalogo.json, il catalogo della home 3D di jayl.store.
//
// La base (nomi, stampe, colore del cerchio) e' src/data/tees-3d.json; prezzo e
// disponibilita' arrivano SEMPRE dai dati veri, a ogni build. Cosi' in home non
// c'e' mai una maglia che la scheda non vende:
//   LISTINO → si vede;  DROP → si vede fra startsAt e endsAt (lo controlla il
//   browser, casa.js);  VAULT o prodotto tolto → non si vede.
import { readFileSync, writeFileSync } from 'node:fs'
import * as dati from '../src/data/admin-products.js'
import { getDrop, productState, basePriceFor, VAULT, DROP } from '../api/_lib/drop.js'

const prodotti = dati.default || dati.adminProducts || Object.values(dati).find(Array.isArray)
const base = JSON.parse(readFileSync(new URL('../src/data/tees-3d.json', import.meta.url), 'utf8'))
const { current } = getDrop()

const collezioni = base.collezioni.map((c) => ({
  ...c,
  maglie: c.maglie.flatMap((m) => {
    const p = prodotti.find((x) => x.id === m.id)
    const stato = productState(m.id)
    if (!p || stato === VAULT) return []
    const finestra = stato === DROP ? { dal: current.startsAt, al: current.endsAt } : {}
    return [{ ...m, prezzo: basePriceFor(p.id, null, p), ...finestra }]
  }),
})).filter((c) => c.maglie.length)

const sempre = collezioni.flatMap((c) => c.maglie).filter((m) => !m.al).length
if (!sempre) { console.error('[tees-catalog] nessuna maglia in listino: la home 3D sarebbe vuota'); process.exit(1) }
writeFileSync(new URL('../public/tees/catalogo.json', import.meta.url), JSON.stringify({ hero: base.hero, collezioni }))
console.log(`[tees-catalog] ${collezioni.map((c) => `${c.nome} ${c.maglie.length}`).join(', ')} (${sempre} sempre in vendita)`)
