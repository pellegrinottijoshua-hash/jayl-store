import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import { getProductById } from '@/data/products'
import { getDrop } from '../../../api/_lib/drop.js'
import NewMark from './NewMark'
import ShippedPrice from './ShippedPrice'
import KineticLine from './KineticLine'
import TrustLine from './TrustLine'
import { VIDEO_VIGNETTE } from './videoVignette'
import { homeVideoSrc } from '@/lib/heroVideo'
import { shortProductName as shortName } from '@/lib/utils'
import { openingColor, sideLooks } from '@/lib/homeFace'
import { trackUmami } from '@/lib/analytics'
import SideThumbs from './SideThumbs'

/**
 * Il drop su desktop: NEW animato come sul telefono, la scia dorata del tempo
 * le tre schede affiancate
 * e tutte visibili, il prezzo grande "shipped" sotto. Badge Etsy, recensioni e
 * iscrizione stanno sotto, in HomePage.
 *
 * I tre video partono insieme (quando tutti e tre hanno dati, o comunque dopo
 * un attimo), girano una volta e restano sul fotogramma finale: tre Pokémon
 * che compaiono nello stesso momento. Passando col mouse su una scheda, il suo
 * video riparte dall'inizio. I bordi sfumano nel nero della pagina, come nel
 * cilindro del telefono (videoVignette). Con "riduci movimento" o il
 * risparmio dati restano le foto.
 *
 * Le schede entrano una dopo l'altra e si inclinano appena verso il mouse
 * (≤4°, solo con mouse vero). In fondo: le miniature Front/Back del colore
 * d'apertura, il nome e «Choose yours», che compare al passaggio (sempre
 * visibile dove l'hover non esiste, come sui tablet).
 */

// Tempo massimo di attesa perche' i tre video siano pronti: dopo, parte chi c'e'.
const START_TIMEOUT_MS = 2500
// Le miniature Front/Back arrivano dopo i video: fuori dal primo caricamento.
const THUMBS_DELAY_MS = 1200
const EASE_OUT_EXPO = [0.16, 1, 0.3, 1]
const TILT_DEG = 4
const FINE_POINTER = '(hover: hover) and (pointer: fine)'

// Una scheda: ingresso a cascata (contenitore esterno) e tilt (interno). Il
// tilt sta attorno al Link e non sul <video>: Chrome disegna il video su un
// suo livello e la sfumatura deve restargli sopra.
function DesktopCard({ index, reduce, children }) {
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const rotateX = useSpring(rx, { stiffness: 150, damping: 18 })
  const rotateY = useSpring(ry, { stiffness: 150, damping: 18 })
  const [tilt] = useState(() => !reduce && typeof window !== 'undefined' && window.matchMedia(FINE_POINTER).matches)

  const onMove = (e) => {
    if (!tilt) return
    const r = e.currentTarget.getBoundingClientRect()
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 2 * TILT_DEG)
    rx.set(-((e.clientY - r.top) / r.height - 0.5) * 2 * TILT_DEG)
  }
  const onLeave = () => { rx.set(0); ry.set(0) }

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 + index * 0.12, ease: EASE_OUT_EXPO }}
    >
      <motion.div
        style={tilt ? { rotateX, rotateY, transformPerspective: 900 } : undefined}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}

export default function DropDesktop() {
  const cfg = getDrop()
  const reduceMotion = useReducedMotion()
  const [saveData] = useState(() => typeof navigator !== 'undefined' && Boolean(navigator.connection?.saveData))

  // Stesse regole di DropHero: i pezzi di `current` finche' ci sono, poi quelli
  // del drop appena chiuso — lo schermo non resta mai vuoto.
  const currentIds     = cfg.current?.productIds || []
  const showingCurrent = currentIds.length > 0
  const shown = showingCurrent ? currentIds : (cfg.previous?.productIds || [])
  const items = shown.map(getProductById).filter(Boolean)
  const entry = showingCurrent ? cfg.current : null
  const price = showingCurrent ? cfg.current.dropPrice : cfg.archivePrice
  const withVideo = !reduceMotion && !saveData

  const [thumbsReady, setThumbsReady] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setThumbsReady(true), THUMBS_DELAY_MS)
    return () => clearTimeout(t)
  }, [])

  // I tre video partono insieme: si aspetta che abbiano tutti dati.
  const videos = useRef([])
  const videoKey = items.map((p) => homeVideoSrc(entry, p) || '').join('|')
  useEffect(() => {
    if (!withVideo) return
    const vids = videos.current.filter(Boolean)
    if (!vids.length) return
    let started = false
    const start = () => {
      if (started) return
      started = true
      vids.forEach((v) => { v.currentTime = 0; v.play().catch(() => {}) })
    }
    const check = () => { if (vids.every((v) => v.readyState >= 3)) start() }
    vids.forEach((v) => v.addEventListener('canplay', check))
    check()
    const timer = setTimeout(start, START_TIMEOUT_MS)
    return () => {
      clearTimeout(timer)
      vids.forEach((v) => v.removeEventListener('canplay', check))
    }
  }, [withVideo, videoKey])

  const replay = (i) => {
    const v = videos.current[i]
    if (!v) return
    v.currentTime = 0
    v.play().catch(() => {})
  }

  return (
    <>
      {items.length > 0 && (
        <div className="h-full min-h-[600px] flex flex-col pt-[78px] pb-4">
          <NewMark word={(showingCurrent && cfg.current?.headline) || 'NEW'} fontSize="clamp(2.5rem, 4vw, 3.75rem)" />
          <KineticLine text="Wearable art · printed for you" className="mb-2" />


          <div className="flex-1 flex items-center justify-center gap-6 xl:gap-10 px-8">
            {items.map((p, i) => {
              const src = withVideo ? homeVideoSrc(entry, p) : null
              const photo = entry?.heroImages?.[p.id] ?? p.heroImage ?? p.image
              const looks = sideLooks(p, openingColor(p, entry))
              return (
                <DesktopCard key={p.id} index={i} reduce={reduceMotion}>
                <Link
                  to={`/product/${p.id}`}
                  onMouseEnter={() => replay(i)}
                  onClick={() => trackUmami('home-choose', { id: p.id, layout: 'desktop' })}
                  className="group relative block overflow-hidden bg-off-black isolate"
                  style={{ height: 'min(calc(100svh - 345px), 820px)', aspectRatio: '2 / 3' }}
                >
                  {/* Col video niente foto sotto: si vedeva per un attimo prima del primo fotogramma. */}
                  {!src && <img src={photo} alt={p.altText || p.name} className="absolute inset-0 w-full h-full object-cover" style={{ objectPosition: '50% 30%' }} />}
                  {src && (
                    <video
                      ref={(el) => {
                        videos.current[i] = el
                        // React non scrive `muted` come attributo: senza, l'autoplay si blocca.
                        if (el) { el.muted = true; el.defaultMuted = true }
                      }}
                      src={src}
                      muted
                      playsInline
                      preload="auto"
                      disablePictureInPicture
                      aria-hidden
                      className="absolute inset-0 w-full h-full object-cover"
                      style={{ objectPosition: '50% 30%' }}
                    />
                  )}
                  {/* z-index esplicito: Chrome disegna il <video> su un suo livello, sopra
                      la sfumatura, e in fondo alla scheda restava una riga del video.
                      -1px: col bordo esatto la foto sporgeva di un pixel. */}
                  <div aria-hidden className="absolute -inset-px z-[1] pointer-events-none" style={{ background: VIDEO_VIGNETTE }} />
                  <div className="absolute z-[2] inset-x-0 bottom-4 flex flex-col items-center gap-2.5 pointer-events-none">
                    {thumbsReady && <SideThumbs looks={looks} size={40} />}
                    <p className="text-center text-white text-[11px] tracking-[0.32em] uppercase pl-[0.32em]">
                      {shortName(p.name)}
                    </p>
                    <p className="text-accent text-[10px] tracking-[0.32em] uppercase pl-[0.32em] opacity-0 translate-y-1 transition duration-300 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 [@media(hover:none)]:opacity-100 [@media(hover:none)]:translate-y-0">
                      Choose yours →
                    </p>
                  </div>
                </Link>
                </DesktopCard>
              )
            })}
          </div>

          <ShippedPrice cents={price} className="pt-4" fontSize="clamp(2.25rem, 3.6vw, 3.25rem)" />
          <TrustLine className="pt-3" />
        </div>
      )}
    </>
  )
}
