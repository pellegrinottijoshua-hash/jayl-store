# Home a 3 potenziata + motion — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** il primo schermo della home di jayl.store dice in 6 secondi cos'è, quanto costa, perché fidarsi e dove toccare, con motion sobrio in tutto il sito.

**Architecture:** la logica pura (scadenza, riga fiducia, colore d'apertura, miniature Front/Back) va in `src/lib/homeFace.js`, testata in Node come gli altri `scripts/test-*.js`. I pezzi visivi sono componenti piccoli in `src/components/drop/`, montati in `DropDesktop` (desktop) e `DropHero` (telefono). Il motion usa solo framer-motion 11 e la Web Animations API.

**Tech Stack:** Vite + React 18, framer-motion 11, Tailwind 3.4, zustand. Test: script Node in `scripts/` lanciati da `npm test` e `prebuild`.

**Spec:** `docs/superpowers/specs/2026-12-03-home-a3-motion-design.md` (approvata da Joshua il 4/12).

## Global Constraints
- Nessuna libreria nuova.
- Palette: nero #111, panna #F5F0E8, bianco, grigi, oro #C4A35A (≤10% della superficie).
- Ai clienti mai «drop» (si dice «new»), mai «merch».
- Testi esatti: riga sotto NEW **«Wearable art · printed for you»**; bottone **«Choose yours»**; fiducia **«★ 4.9 Etsy · ends in 4d 11h»**, fuori finestra **«★ 4.9 Etsy · free worldwide shipping»**.
- Il 4.9 è `RATING` esportato da `src/components/EtsyRating.jsx`; la scadenza è `drop.current.endsAt`. Mai numeri scritti a mano.
- Scadenza in giorni e ore, aggiornata ogni minuto.
- Ingressi ≤600 ms; nessun loop infinito nuovo (NEW e `logo-breathe` esistono già).
- «Riduci movimento» attivo: niente animazioni, tutto visibile subito.
- Non toccare: home Zack, mondo Zack (`isZack`), cassa, schede prodotto (tranne l'import delle aree di stampa).
- Lint: zero errori nuovi, nessuna regola spenta. Niente push senza il sì di Joshua.

## Review Focus
1. **Drop non in corso** (prima di `startsAt`, dopo `endsAt`, `current` vuoto, `endsAt` malformato): riga «free worldwide shipping», mai «NaN» o tempi negativi. → test in Task 1.
2. **Maglia con un lato solo** (niente `altPrintFileUrl`, colore fuori da `FRONT_OK_COLORS`) o colore senza mockup liscio: una miniatura, o nessuna; mai un'immagine rotta. → test in Task 1.
3. **Schermi bassi** (desktop 1280×720, telefono 375×667): primo schermo senza scroll, niente sovrapposizioni. → verifica in Task 2.
4. **Riduci movimento / risparmio dati**: niente resta a opacità 0. → verifica in Task 6.
5. **Tablet touch ≥640 px** (niente hover): «Choose yours» visibile senza passaggio del mouse, tilt spento. → requisito di Task 3.

## Note dallo stato del codice (4/12)
- Su telefono l'iscrizione è **già** sotto il primo schermo (`HomePage.jsx`, sezione dopo `HomeReviews`): la proposta della spec è già realtà, non c'è niente da spostare.
- Aggiungere al carrello apre subito il cassetto (`openCart()`), che copre l'icona del carrello: il «volo verso il carrello» non si vedrebbe. **Mia scelta:** il pezzo appena aggiunto entra nel cassetto con un piccolo scorrimento e un lampo oro; il bottone «Added to Cart ✓» c'è già.

---

### Task 1: logica pura della home + aree di stampa condivise

**Files:**
- Create: `src/lib/homeFace.js`
- Modify: `src/data/mockupLibrary.js` (aggiunge le aree), `src/pages/ProductPage.jsx:283-286` (le importa invece di definirle)
- Test: `scripts/test-home-face.js`; aggiungerlo a `test` e `prebuild` in `package.json`

**Interfaces:**
- Produces:
  - `FRONT_PRINT_AREA`, `BACK_PRINT_AREA` esportate da `src/data/mockupLibrary.js` (stessi valori di oggi in ProductPage).
  - `endsInLabel(endsAt: string, now: Date) -> string | null`: `"4d 11h"` se ≥1 giorno, `"11h 20m"` se <1 giorno, `"20m"` se <1 ora, `null` se scaduto o `endsAt` non valido. Arrotonda per difetto.
  - `trustText({ live: boolean, endsAt: string, now: Date, rating: number }) -> string`.
  - `openingColor(product, current) -> string | null`: `current.defaults[product.id].color` se è fra `product.colors`, altrimenti `product.colors[0].id`.
  - `sideLooks(product, colorId) -> Array<{ side: 'front'|'back', base: string, print: string, area }>`: un elemento per lato di `sidesFor(product, colorId)`, principale per primo; `base = plainMockup(colorId, side)`, `print = /prints/<id>/<side>.webp`, `area` = l'area del lato. Lati senza mockup liscio esclusi.

- [ ] **Step 1: scrivere il test che fallisce** — `scripts/test-home-face.js`, stile di `test-shown-colors.js` (contatore `failures`, `process.exit(1)`):
  - `endsInLabel('2026-12-08T00:15:00Z', new Date('2026-12-03T13:15:00Z')) === '4d 11h'`
  - `endsInLabel('2026-12-08T00:15:00Z', new Date('2026-12-07T12:55:00Z')) === '11h 20m'`
  - `endsInLabel('2026-12-08T00:15:00Z', new Date('2026-12-07T23:55:00Z')) === '20m'`
  - `endsInLabel('2026-12-08T00:15:00Z', new Date('2026-12-09T00:00:00Z')) === null`
  - `endsInLabel('2026-12-08 00:15', …) === null` e `endsInLabel(undefined, …) === null`
  - `trustText({ live: true, endsAt: '2026-12-08T00:15:00Z', now: new Date('2026-12-03T13:15:00Z'), rating: 4.9 }) === '★ 4.9 Etsy · ends in 4d 11h'`
  - `trustText({ live: false, … }) === '★ 4.9 Etsy · free worldwide shipping'`, e lo stesso con `live: true` ma scaduto
  - su tutti i `drop.current.productIds` di `admin-products.js`: `openingColor` è uno dei `colors`; Sudowoodo → `military-green`; `sideLooks` ha 1 o 2 elementi, ogni `base` esiste in `public/`
  - prodotto finto senza `altPrintFileUrl` → `sideLooks` lungo 1; colore `'not-a-color'` → `[]`
- [ ] **Step 2:** `node scripts/test-home-face.js` → FAIL (modulo mancante).
- [ ] **Step 3:** implementare `homeFace.js` (importa solo `printSides.js` e `mockupLibrary.js`, niente `@/`: deve girare in Node); spostare le due aree in `mockupLibrary.js` e importarle in ProductPage.
- [ ] **Step 4:** `node scripts/test-home-face.js` → PASS; `npm test` → tutto verde.
- [ ] **Step 5:** commit `home: logica di scadenza, fiducia e miniature Front/Back (homeFace)`.

### Task 2: riga sotto NEW e riga fiducia, telefono e desktop

**Files:**
- Create: `src/components/drop/KineticLine.jsx`, `src/components/drop/TrustLine.jsx`
- Modify: `src/components/EtsyRating.jsx` (`export const RATING`), `src/components/drop/DropDesktop.jsx`, `src/components/drop/DropHero.jsx`

**Interfaces:**
- Consumes: `trustText`, `RATING`, `dropWindowState` (`src/components/drop/dropWindowState.js`, `LIVE`).
- Produces: `<KineticLine text="Wearable art · printed for you" />`, `<TrustLine />` (legge `getDrop()` da sé).

- [ ] **Step 1:** `KineticLine`: parole che salgono da sfocate (`blur(8px)`, y 0.4em, opacità 0) a nitide, una volta, sfasate di 0.08 s, partenza 0.6 s (dopo la prima entrata di NEW). Panna 60%, `text-[11px] tracking-[0.32em] uppercase`, centrata, `pl` pari al tracking come ShippedPrice. Con riduci movimento: statica.
- [ ] **Step 2:** `TrustLine`: `trustText({ live: state === LIVE, endsAt: cfg.current?.endsAt, now, rating: RATING })`; `now` in uno stato aggiornato da `setInterval` ogni 60 000 ms. «★ 4.9 Etsy» panna 60%, la parte dopo il punto in oro (`text-accent`) al 70%. Stessa misura di KineticLine.
- [ ] **Step 3:** montarle: KineticLine subito dopo `NewMark`, TrustLine subito dopo `ShippedPrice`, in entrambi i file. Desktop: l'altezza scheda passa da `calc(100svh - 295px)` a quello che serve per stare in uno schermo (partire da `- 345px`, misurare).
- [ ] **Step 4: verifica** con `site-jayl` (porta 5181): 1440×900, 1280×720, 375×812, 375×667. Primo schermo senza scroll (`document.scrollingElement.scrollHeight` della prima sezione ≤ `innerHeight`), nessun testo sopra le maglie, scadenza giusta contro `endsAt`. `npm run lint` senza errori nuovi.
- [ ] **Step 5:** commit `home: riga sotto NEW e riga ★4.9 con la scadenza`.

### Task 3: schede desktop — cascata, tilt, Front/Back, «Choose yours»

**Files:**
- Create: `src/components/drop/SideThumbs.jsx`
- Modify: `src/components/drop/DropDesktop.jsx`

**Interfaces:**
- Consumes: `openingColor`, `sideLooks`, `trackUmami` (`src/lib/analytics.js`).
- Produces: `<SideThumbs looks={…} size={number} />`: un quadrato bianco per lato, mockup liscio `object-contain` e il disegno nell'area, etichetta F / B piccola. Niente se `looks` è vuoto.

- [ ] **Step 1:** cascata d'ingresso: ogni scheda da opacità 0 e y 16 px a pieno, sfasate di 0.12 s, durata 0.5 s, `EASE_OUT_EXPO` come NewMark.
- [ ] **Step 2:** tilt: `rotateX`/`rotateY` ≤4° dalla posizione del mouse, con `useSpring`, su un contenitore attorno al `Link` (non sul `<video>`: vedi il commento z-index). Solo con `(hover: hover) and (pointer: fine)`; torna a 0 all'uscita.
- [ ] **Step 3:** in fondo alla scheda, sopra il nome: `SideThumbs` (sempre visibili, 40 px) e, sotto il nome, «Choose yours →» in oro che compare al passaggio (opacità + 4 px). Su dispositivi senza hover è sempre visibile (`[@media(hover:none)]:opacity-100`).
- [ ] **Step 4:** clic sulla scheda → `trackUmami('home-choose', { id: p.id, layout: 'desktop' })` prima di navigare.
- [ ] **Step 5: verifica** su 1440×900: le 3 schede, miniature giuste per colore (Sudowoodo military-green), nessuna immagine rotta (`img.naturalWidth > 0`), video che partono ancora insieme, riduci movimento → niente cascata né tilt. Lint.
- [ ] **Step 6:** commit `home desktop: schede che entrano, tilt, Front/Back e Choose yours`.

### Task 4: telefono — suggerimento Front/Back e misura

**Files:**
- Modify: `src/components/drop/DropHero.jsx`

**Interfaces:**
- Consumes: `sideLooks`, `openingColor`, `trackUmami`.

- [ ] **Step 1:** sotto il nome della scheda davanti, in panna 60% e stessa animazione del nome: **«tap · front/back»** se `sideLooks(...).length === 2`, altrimenti niente.
- [ ] **Step 2:** tocco sulla scheda davanti che apre il prodotto → `trackUmami('home-choose', { id, layout: 'mobile' })`. Le laterali no (girano il cilindro).
- [ ] **Step 3: verifica** su 375×812 e 375×667: il cilindro gira ancora con swipe, il suggerimento non copre il nome, primo schermo senza scroll. Lint.
- [ ] **Step 4:** commit `home telefono: suggerimento front/back e evento home-choose`.

### Task 5: logo JAYL che si disegna

**Files:**
- Modify: `src/components/JaylMark.jsx` (prop `draw`), `src/components/layout/Navbar.jsx` (`NavLogo`)

**Interfaces:**
- Produces: `JaylMark({ …, draw = false })`: con `draw` il path è un `motion.path` che traccia il contorno (`pathLength` 0→1, 0.9 s, `stroke` currentColor) e poi si riempie (`fillOpacity` 0→1, 0.3 s). Senza `draw`, identico a oggi.

- [ ] **Step 1:** `NavLogo` passa `draw` solo alla prima visita della sessione (`sessionStorage['jaylMarkDrawn']`, scritto dopo il primo disegno) e mai con riduci movimento.
- [ ] **Step 2:** al passaggio del mouse, un ripasso: un secondo path solo contorno, oro, `pathLength` 0→1 in 0.6 s, poi sparisce. `logo-breathe` resta com'è.
- [ ] **Step 3: verifica**: prima apertura il logo si disegna; ricaricando nella stessa scheda no; sul fondo panna resta nero; mondo Zack non toccato. Lint.
- [ ] **Step 4:** commit `logo JAYL che si disegna alla prima visita`.

### Task 6: cambio pagina, carrello, archivio

**Files:**
- Modify: `src/App.jsx`, `src/components/cart/CartDrawer.jsx`, `src/pages/HomePage.jsx` (`ArchiveStrip`, `ArchiveReel`)

- [ ] **Step 1: cambio pagina.** In App, un `ref` su `<main>` e un `useLayoutEffect` su `pathname`: dissolvenza `el.animate([{opacity:0},{opacity:1}], {duration:180, easing:'ease-out'})`. Non al primo caricamento (non deve pesare sull'LCP), non nel mondo Zack, non con riduci movimento. Nessun remount: `ScrollToTop` resta com'è.
- [ ] **Step 2: carrello.** Lista del cassetto in `<AnimatePresence initial={false}>`, ogni `li` un `motion.li`: chi entra scorre da x 24 px e fa un lampo oro (sfondo oro/15% → trasparente, 1.2 s); chi esce sfuma. La quantità fa un piccolo «pop» quando cambia.
- [ ] **Step 3: archivio.** `useScroll` sulla sezione, `y` da −3% a 3% su un contenitore delle foto alto il 108% (la foto non scopre mai il fondo). Lo zoom al passaggio di ArchiveStrip resta sulla `img`. Con riduci movimento niente.
- [ ] **Step 4: verifica**: navigando home → scheda → indietro la posizione di scroll è giusta; aggiungere al carrello mostra l'ingresso; archivio scorre senza bordi vuoti; mondo Zack invariato su `site-zack` (5182). Lint.
- [ ] **Step 5:** commit `motion: cambio pagina, ingresso nel carrello, parallasse dell'archivio`.

### Task 7: verifica finale e STATO

- [ ] **Step 1:** `npm run lint` (0 errori), `npm test` (verde).
- [ ] **Step 2: LCP prima/dopo.** Build di produzione prima e dopo (`npm run build`, `preview` sulla 4179, pagina `/jayl`, viewport 375×812): `PerformanceObserver` su `largest-contentful-paint`, 3 caricamenti ciascuno, mediana. Dopo ≤ prima + 100 ms.
- [ ] **Step 3: riduci movimento** (emulazione `prefers-reduced-motion: reduce`): nessuna animazione, niente a opacità 0, prima e seconda schermata.
- [ ] **Step 4:** screenshot desktop e telefono per Joshua.
- [ ] **Step 5:** aggiornare `STATO.md` (≤30 righe), committare spec, piano e STATO. **Push solo dopo il sì di Joshua**, poi `/sync-main` e `/verify-live`.
