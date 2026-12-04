/**
 * Mockup lisci Gildan 64000, fronte e retro, per ogni colore: stessi render e
 * stessa inquadratura di Gelato (public/mockups/gildan-64000/{colore}-front|back.jpg,
 * da ~/Desktop/jayl streetwear/plain front|back gildan). Servono al trittico
 * della scheda prodotto: il lato non stampato, il colletto e la base su cui
 * appoggiare il disegno del fronte.
 */
export const MOCKUP_COLORS = new Set(['azalea','black','cardinal-red','carolina-blue','charcoal','daisy','dark-chocolate','dark-heather','gold','graphite-heather','heather-maroon','heather-navy','heather-purple','heather-red','heather-royal','ice-grey','irish-green','light-blue','maroon','military-green','natural','navy','purple','red','royal','rs-sport-grey','sand','white'])

export const plainMockup = (colorId, side) =>
  MOCKUP_COLORS.has(colorId) ? `/mockups/gildan-64000/${colorId}-${side}.jpg` : null

// Dove cade il disegno sui mockup qui sopra, in frazioni dell'immagine
// quadrata. Fronte: ricavata da maglie front vere (file di stampa ↔ dove
// Gelato lo mostra nel suo render), il canvas 3661×4843 copre x 32,5→67,5% e
// y 24,4→71,5%. Retro: stesso calcolo su un render Gelato stampato (Kabutops
// sand) contro il retro liscio dello stesso colore. Le usano la scheda
// prodotto (trittico) e le miniature Front/Back della home.
export const FRONT_PRINT_AREA = { left: 0.325, top: 0.244, width: 0.35, height: 0.471 }
export const BACK_PRINT_AREA  = { left: 0.348, top: 0.175, width: 0.301, height: 0.396 }
