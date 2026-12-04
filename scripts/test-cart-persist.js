#!/usr/bin/env node
// Il carrello salvato deve tornare quando si riapre il sito.
//
// Bug trovato il 4/12: cartStore aveva due getter (itemCount, subtotal) che
// chiamavano get() mentre lo store si stava ancora creando. Il merge di
// zustand/persist li leggeva durante il primo caricamento, get() era ancora
// vuoto e la lettura lanciava: hasHydrated() restava false e il carrello
// ripartiva vuoto a ogni ricarica, anche in produzione.
//
// Run: node scripts/test-cart-persist.js

let failures = 0
const fail = (msg) => { failures++; console.error(`  ✗ ${msg}`) }

const saved = {
  state: {
    items: [{
      variantKey: 'chansey-t-shirt__M__white__none',
      product: { id: 'chansey-t-shirt', name: 'Chansey T-Shirt', price: 2000 },
      size: 'M', color: 'white', frame: undefined, print: null, quantity: 2, unitPrice: 2000,
    }],
  },
  version: 0,
}
const disk = new Map([['jayl-cart', JSON.stringify(saved)]])
// zustand/persist legge window.localStorage: in Node si finge il browser.
globalThis.window = globalThis
globalThis.localStorage = {
  getItem: (k) => disk.get(k) ?? null,
  setItem: (k, v) => { disk.set(k, String(v)) },
  removeItem: (k) => { disk.delete(k) },
}

const { useCartStore } = await import('../src/store/cartStore.js')

if (!useCartStore.persist.hasHydrated()) fail('il carrello salvato non e\' stato riletto (hasHydrated false)')
const items = useCartStore.getState().items
if (items.length !== 1) fail(`attesi 1 pezzo nel carrello, trovati ${items.length}`)
else if (items[0].quantity !== 2) fail(`quantita' attesa 2, trovata ${items[0].quantity}`)

// E si salva ancora: aggiungere un pezzo riscrive il disco.
useCartStore.getState().addItem({ id: 'farfetch-d-t-shirt', price: 2000 }, { size: 'L', color: 'white' })
const after = JSON.parse(disk.get('jayl-cart') || '{}')?.state?.items || []
if (after.length !== 2) fail(`dopo addItem attesi 2 pezzi salvati, trovati ${after.length}`)

if (failures) { console.error(`✗ cart-persist: ${failures} errori`); process.exit(1) }
console.log('✓ cart-persist: il carrello salvato torna alla riapertura')
