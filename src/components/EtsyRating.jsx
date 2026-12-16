import { Star } from 'lucide-react'

/**
 * Badge col punteggio del negozio su Etsy, sotto il prezzo della home.
 * Scheda bianca col logo Etsy arancione e le stelle arancioni; un clic porta
 * allo shop. Il valore è quello che Etsy mostra nello shop: va aggiornato a
 * mano qui sotto quando cambia in modo visibile.
 */
// Esportato: lo riusa la riga sotto il prezzo della home (TrustLine).
export const RATING = 4.9
// Vendite e recensioni sullo shop Etsy (dashboard 16/12: 93 vendite, 20
// recensioni). Le vendite si mostrano arrotondate per difetto ("90+"), cosi'
// restano vere anche se ci si dimentica di aggiornarle.
export const REVIEWS = 20
export const SALES_FLOOR = 90
const SHOP_URL = 'https://www.etsy.com/shop/JaylArtStore'
const ETSY_ORANGE = '#E0693A'

// className: il contenitore. La home Zack passa il suo (niente w-screen ne'
// bg-off-black di JAYL, il fondo resta il nero di Zack).
export default function EtsyRating({ className = 'w-screen bg-off-black px-5 pt-8 pb-3 sm:pt-10 flex justify-center' }) {
  return (
    <section data-nav-theme="dark" className={className}>
      <a
        href={SHOP_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Rated ${RATING} out of 5 from ${REVIEWS} reviews and ${SALES_FLOOR}+ sales on Etsy — open our Etsy shop`}
        className="flex items-stretch bg-white text-neutral-800 rounded-sm overflow-hidden shadow-lg transition-opacity hover:opacity-90"
      >
        <span className="flex items-center justify-center bg-neutral-100 px-4 sm:px-5 font-sans font-bold text-2xl sm:text-3xl leading-none">
          {RATING}
        </span>
        <span className="flex flex-col justify-center gap-1 px-3 sm:px-4 py-2">
          <span className="flex items-center gap-2.5">
            <img src="/etsy-logo.png" alt="Etsy" className="h-5 sm:h-6 w-auto" width="49" height="24" />
            <span className="h-4 w-px bg-neutral-300" aria-hidden="true" />
            <span className="font-sans text-[10px] sm:text-xs tracking-[0.12em] uppercase">Customer Reviews</span>
          </span>
          <span className="flex items-center gap-2" aria-hidden="true">
            <span className="flex gap-1">
              {Array.from({ length: 5 }, (_, i) => (
                <Star key={i} size={15} strokeWidth={0} fill={ETSY_ORANGE} />
              ))}
            </span>
            <span className="font-sans text-[11px] sm:text-xs text-neutral-600 whitespace-nowrap">
              ({REVIEWS}) · <span className="font-semibold text-neutral-800">{SALES_FLOOR}+ sales</span>
            </span>
          </span>
        </span>
      </a>
    </section>
  )
}
