import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Volume2, VolumeX } from 'lucide-react'
import { products } from '@/data/products'
import { isZackProduct, ZACK_SOCIAL } from '@/lib/world'
import { useZackWorld } from '@/lib/zackWorld'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useThemeStore } from '@/store/themeStore'
import { useCartStore } from '@/store/cartStore'
import { stopSong } from '@/lib/zackSong'
import Money from '@/components/Money'
import WasPrice from '@/components/WasPrice'
import EtsyRating from '@/components/EtsyRating'
import '@/zack-world/mondo.css'

// La home di zacktheduck.com, dall'alto in basso (il 3D: src/zack-world/mondo.js).
// Zack; il negozio; gli altri sei, uno per schermata e tutti da usare (tasti,
// frecce, spazio, tocco); poi tutti insieme con le gag; il gatto critico, il
// primo minigioco; i video; il footer vero (App). Una cosa per schermata.
// Nomi, prezzi e link vengono dal catalogo; le foto scontornate dei capi
// stanno in public/zack/vivo/capi/<id>.webp.
// Senza WebGL 2, o se qualcosa non si carica, App mostra ZackHomePage.

const ORDER = ['zack-the-duck-tee', 'zack-the-duck-crewneck', 'zack-the-duck-hoodie']
const garments = ORDER.map((id) => products.find((p) => p.id === id && isZackProduct(p))).filter(Boolean)
const NAME = { 'zack-the-duck-tee': 'Tee', 'zack-the-duck-crewneck': 'Crewneck', 'zack-the-duck-hoodie': 'Hoodie' }
const [INSTAGRAM, YOUTUBE, TIKTOK] = ['instagram', 'youtube', 'tiktok'].map((k) => ZACK_SOCIAL.find((s) => s.key === k).href)
const CAST = [
  ['tartaruga', 'Tortoise', 'Always on beat. Nobody else hears it.'],
  ['piccione', 'Pigeon', 'Not dead. Waiting for food.'],
  ['gabbiano', 'Seagull', 'He is winning. Ask him at what.'],
  ['gatto', 'Cat', 'He has seen better.'],
  ['formica', 'Ant', 'Here to take things away.'],
  ['falena', 'Moth', 'You are the lamp.'],
]
const DOTS = [['zack', 'Zack'], ['shop', 'Shop'], ...CAST, ['together', 'Together'], ['critic', 'The critic'], ['films', 'Films']]
const touch = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches

export default function ZackWorldPage() {
  const root = useRef(null)
  const video = useRef(null)
  const navigate = useNavigate()
  const go = useRef(navigate)
  go.current = navigate
  const { hash } = useLocation()
  const start = useRef(hash.slice(1))
  const [ready, setReady] = useState(false)
  const [sound, setSound] = useState(false)
  const zone = useZackWorld((s) => s.zone)
  const goTo = useZackWorld((s) => s.goTo)
  const setPageTheme = useThemeStore((s) => s.setPageTheme)
  useEffect(() => { setPageTheme?.('light') }, [setPageTheme])

  // Prima di ScrollToTop (App), cosi' lo snap c'e' gia' quando la pagina si posa.
  useLayoutEffect(() => {
    const html = document.documentElement
    html.classList.add('zv-html')
    // «Indietro» da una scheda: subito al negozio, senza aspettare il 3D.
    const at = start.current && root.current.querySelector(`[data-z="${CSS.escape(start.current)}"]`)
    if (at) window.scrollTo({ top: at.offsetTop, behavior: 'instant' })
    return () => html.classList.remove('zv-html')
  }, [])

  useEffect(() => {
    const { setZone, setGoTo, turnOff } = useZackWorld.getState()
    let gone = false, world = null
    import('@/zack-world/mondo.js')
      .then(({ avvia }) => (gone ? null : avvia(root.current, {
        inizio: start.current,
        zona: setZone,
        // «Indietro» dalla scheda riporta al filo coi capi, non all'inizio.
        apri: (href) => { go.current('/#shop', { replace: true }); go.current(href) },
        occupato: () => useCartStore.getState().isOpen || document.body.style.overflow === 'hidden',
      })))
      .then((w) => {
        if (!w) return
        if (gone) { w.ferma(); return }
        world = w
        if (import.meta.env.DEV) window.prova = w.prova
        setGoTo(w.vaiA)
        setReady(true)
      })
      .catch((err) => { console.error('[zack-world]', err); if (!gone) turnOff() })
    return () => {
      gone = true
      world?.ferma()
      setGoTo(null)
    }
  }, [])

  // Il video si carica e si muove solo quando si arriva ai film.
  useEffect(() => {
    const v = video.current
    if (!v) return
    if (zone === 'films') v.play().catch(() => {})
    else { v.pause(); setSound(false) }
  }, [zone])
  useEffect(() => {
    if (video.current) video.current.muted = !sound
    if (sound) stopSong()
  }, [sound])
  useEffect(() => {
    const off = () => setSound(false)
    window.addEventListener('zk-song-start', off)
    return () => window.removeEventListener('zk-song-start', off)
  }, [])

  usePageMeta({
    title: 'Zack the Duck — Official Site & Merch',
    description: 'Zack the Duck: the deadpan duck. Draw with him, play with the other six, face the cat. Tee, hoodie and crewneck. Free worldwide shipping.',
    image: '/zack/og-zack.jpg',
    url: 'https://zacktheduck.com/',
  })

  return (
    <div ref={root} className={`zv${ready ? ' pronto' : ''}`}>
      <section className="z" data-z="zack">
        <h1>Zack the Duck</h1>
        <div className="basso su">
          <p id="invito">{touch ? 'Hold, then draw. He will follow. It will not last.' : 'Draw something. He will follow. It will not last.'}</p>
          <div className="tasti" id="tastiZack" role="group" aria-label="Things he may draw" />
        </div>
      </section>

      <section className="z" data-z="shop" id="negozio">
        <div className="testo su">
          <h2>The shop</h2>
          <p>Wear the duck. Ships free, worldwide.</p>
          <EtsyRating className="zv-etsy" />
        </div>
        <div className="capi su">
          {garments.map((p) => (
            <a key={p.id} className="capo" data-id={p.id} href={`/product/${p.id}`}>
              <img src={`/zack/vivo/capi/${p.id}.webp`} alt="" loading="lazy" />
              <b>{NAME[p.id]}</b>
              <span>
                <Money cents={p.price} /> <WasPrice was={p.compareAtPrice} now={p.price} />
              </span>
            </a>
          ))}
        </div>
      </section>

      {CAST.map(([k, name, line]) => (
        <section key={k} className="z uno" data-z={k} aria-label={`${name}, playable`}>
          <h2 aria-label={name}>{[...name].map((l, i) => <span key={i} aria-hidden="true">{l}</span>)}</h2>
          <div className="basso su">
            <p className="frase">{line}</p>
            <div className="tasti" role="group" aria-label={`${name}: moves`} />
          </div>
        </section>
      ))}

      <section className="z" data-z="together">
        <div className="testo"><h2>All together</h2><p>It does not go well.</p></div>
        <div className="basso fila su" id="gag" role="group" aria-label="Gags" />
      </section>

      <section className="z" data-z="critic">
        <div className="testo" id="invitoC">
          <h2>The critic</h2>
          <p>Copy the shape. Zack holds the feather. The cat gives a number. Nobody gets a ten.</p>
        </div>
        <div id="voto" aria-hidden="true" />
        <div id="carta" className="su" hidden><div /><div id="cosa" /></div>
        <div className="basso su"><p id="dice" role="status" /><button className="b pieno" id="via" type="button">Face him</button></div>
      </section>

      <section className="z" data-z="films">
        <div className="testo"><h2>Short films</h2><p>He draws. Things happen. He does not care.</p></div>
        <div className="film su">
          <video ref={video} src="/zack/video/zack-spotted.mp4" poster="/zack/video/zack-spotted.jpg" muted loop playsInline preload="none" />
          <button type="button" onClick={() => setSound((s) => !s)} aria-label={sound ? 'Sound off' : 'Sound on'}>
            {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
        </div>
        <div className="basso fila su">
          <a className="b pieno" href={YOUTUBE} target="_blank" rel="noopener noreferrer">Watch on YouTube</a>
          <a className="b" href={INSTAGRAM} target="_blank" rel="noopener noreferrer">Instagram</a>
          <a className="b" href={TIKTOK} target="_blank" rel="noopener noreferrer">TikTok</a>
        </div>
      </section>

      <nav className="punti" aria-label="Sections">
        {DOTS.map(([k, name]) => (
          <button key={k} type="button" onClick={() => goTo?.(k)} aria-label={name} aria-current={zone === k || undefined}><span>{name}</span></button>
        ))}
      </nav>
    </div>
  )
}
