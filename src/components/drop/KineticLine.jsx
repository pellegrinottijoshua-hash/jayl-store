import { motion, useReducedMotion } from 'framer-motion'

// La riga sotto NEW, in home (telefono e desktop): cosa vendiamo, in una
// riga. Le parole salgono da sfocate a nitide una dopo l'altra, una volta
// sola, appena dopo la prima entrata di NEW. Poi restano ferme: NEW e' gia'
// il movimento che torna.
const START   = 0.6   // s: dopo le prime lettere di NEW
const STAGGER = 0.08
const EASE_OUT_EXPO = [0.16, 1, 0.3, 1]

export default function KineticLine({ text, className = '' }) {
  const reduce = useReducedMotion()
  const words = text.split(' ')
  return (
    // Niente aria-label + parole nascoste (come NewMark): su un <p> l'etichetta
    // non conta per i lettori di schermo, che leggono il testo delle parole.
    <p className={`text-center text-cream/60 text-[11px] tracking-[0.32em] pl-[0.32em] uppercase leading-none select-none ${className}`}>
      {words.map((w, i) => (
        <span key={i}>
          <motion.span
            className="inline-block will-change-transform"
            initial={reduce ? false : { opacity: 0, y: '0.4em', filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: '0em', filter: 'blur(0px)' }}
            transition={{ duration: 0.7, delay: START + i * STAGGER, ease: EASE_OUT_EXPO }}
          >
            {w}
          </motion.span>
          {i < words.length - 1 && ' '}
        </span>
      ))}
    </p>
  )
}
