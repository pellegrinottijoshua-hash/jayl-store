import { useEffect, useState } from 'react'
import { getDrop } from '../../../api/_lib/drop.js'
import { RATING } from '@/components/EtsyRating'
import { trustText } from '@/lib/homeFace'
import { dropWindowState, LIVE } from './dropWindowState'

// La riga sotto il prezzo, in home: il punteggio Etsy e, mentre i pezzi
// nuovi sono in vendita, quanto manca alla chiusura ("ends in 4d 11h").
// Fuori finestra: la spedizione gratuita. Giorni e ore, aggiornati ogni
// minuto: niente secondi che corrono (meno ansia, meno render).
export default function TrustLine({ className = '' }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  const cfg = getDrop()
  const { state } = dropWindowState(cfg, now)
  const text = trustText({ live: state === LIVE, endsAt: cfg.current?.endsAt, now, rating: RATING })
  const [rating, rest] = text.split(' · ')

  return (
    <p className={`text-center text-[11px] tracking-[0.32em] pl-[0.32em] uppercase leading-none text-cream/60 ${className}`}>
      {rating}
      <span aria-hidden> · </span>
      <span className="text-accent/80 [[data-site-theme=cream]_&]:text-ink/70">{rest}</span>
    </p>
  )
}
