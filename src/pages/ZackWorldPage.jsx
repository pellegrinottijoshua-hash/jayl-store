import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Volume2, VolumeX } from 'lucide-react'
import { products } from '@/data/products'
import { isZackProduct, ZACK_SOCIAL } from '@/lib/world'
import { useZackWorld } from '@/lib/zackWorld'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useThemeStore } from '@/store/themeStore'
import { useCartStore } from '@/store/cartStore'
import { bySize } from '@/data/sizeGuides'
import { putInBag } from '@/lib/zackBag'
import { stopSong } from '@/lib/zackSong'
import Money from '@/components/Money'
import WasPrice from '@/components/WasPrice'
import EtsyRating from '@/components/EtsyRating'
import '@/zack-world/mondo.css'

// La home di zacktheduck.com, dall'alto in basso (il 3D: src/zack-world/mondo.js).
// Zack; il negozio; i tre giochi, in una schermata sola; gli altri sei, uno per
// schermata e tutti da usare (la striscia delle mosse, frecce, spazio, tocco);
// poi tutti insieme con le gag; i video; il footer vero (App).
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
const touch = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
const GAMES = [
  ['flap', 'Forgot to flap', touch ? 'Tap. He will not do it on his own.' : 'Click or press space. He will not do it on his own.', 'Wake him'],
  ['run', 'Zack never runs', touch ? 'Things come to him. Swipe to go around. Swipe down to duck.' : 'Things come to him. Arrows to go around, up to hop, down to duck.', 'Go on'],
  ['sling', 'Not dead', 'Pull him back. Aim at lunch. Let go.', 'Load him'],
]
const DOTS = [['zack', 'Zack'], ['shop', 'Shop'], ['play', 'Play'], ...CAST, ['together', 'Together'], ['films', 'Films']]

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
  const [game, setGame] = useState(() => (GAMES.some(([k]) => k === start.current) ? start.current : 'flap'))
  const world = useRef(null)
  const setPageTheme = useThemeStore((s) => s.setPageTheme)
  useEffect(() => { setPageTheme?.('light') }, [setPageTheme])

  // Prima di ScrollToTop (App), cosi' lo snap c'e' gia' quando la pagina si posa.
  useLayoutEffect(() => {
    const html = document.documentElement
    html.classList.add('zv-html')
    // «Indietro» da una scheda: subito al negozio, senza aspettare il 3D.
    const at = start.current && (root.current.querySelector(`[data-z="${CSS.escape(start.current)}"]`) || (start.current === 'play' && root.current.querySelector('.giochi')))
    if (at) window.scrollTo({ top: at.offsetTop, behavior: 'instant' })
    return () => html.classList.remove('zv-html')
  }, [])

  useEffect(() => {
    const { setZone, setGoTo, turnOff } = useZackWorld.getState()
    let gone = false
    import('@/zack-world/mondo.js')
      .then(({ avvia }) => (gone ? null : avvia(root.current, {
        inizio: start.current,
        zona: setZone,
        gioco: setGame,
        // «Indietro» dalla scheda riporta al filo coi capi, non all'inizio.
        apri: (href) => { go.current('/#shop', { replace: true }); go.current(href) },
        aggiungi: putInBag,
        occupato: () => useCartStore.getState().isOpen || document.body.style.overflow === 'hidden',
      })))
      .then((w) => {
        if (!w) return
        if (gone) { w.ferma(); return }
        world.current = w
        if (import.meta.env.DEV) window.prova = w.prova
        setGoTo(w.vaiA)
        setReady(true)
      })
      .catch((err) => { console.error('[zack-world]', err); if (!gone) turnOff() })
    return () => {
      gone = true
      world.current?.ferma()
      world.current = null
      setGoTo(null)
    }
  }, [])

  // Cambia gioco: il mondo rimisura le schermate.
  useLayoutEffect(() => { world.current?.pianta() }, [game])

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
    description: 'Zack the Duck: the deadpan duck. Draw with him, play with the other six, waste time on three games. Tee, hoodie and crewneck. Free worldwide shipping.',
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
          <p>They all look at you. Ships free, worldwide.</p>
          <EtsyRating className="zv-etsy" />
        </div>
        <div className="capi su">
          {garments.map((p) => (
            <div key={p.id} className="capo" data-id={p.id}>
              <Link to={`/product/${p.id}`} title="Photos, details, size guide">{NAME[p.id]}<span>Photos and details</span></Link>
              <span className="prezzo">
                <Money cents={p.price} /> <WasPrice was={p.compareAtPrice} now={p.price} />
              </span>
              <div className="taglie" role="group" aria-label={`${NAME[p.id]}, size`}>
                {[...p.sizes].sort(bySize).map((x) => <button key={x.id} type="button" data-t={x.id}>{x.label}</button>)}
              </div>
              <button type="button" className="b pieno prendi" aria-label={`Take it: put the ${NAME[p.id]} in the bag`}>Take it</button>
            </div>
          ))}
        </div>
      </section>

      <div className="giochi" id="play">
        <div className="quale su" role="group" aria-label="Pick a game">
          {GAMES.map(([k, name]) => <button key={k} type="button" aria-pressed={game === k} onClick={() => setGame(k)}>{name}</button>)}
        </div>
        {GAMES.map(([k, name, line, cta]) => (
          <section key={k} className="z gioco" data-z={k} data-stato="invito" hidden={game !== k} aria-label={`${name}, a game`}>
            <div className="testo"><h2>{name}</h2><p>{line}</p></div>
            <div className="conto" aria-hidden="true" />
            <div className="basso su"><p className="esito" role="status" /><button className="b pieno via" type="button">{cta}</button></div>
          </section>
        ))}
      </div>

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
        <div className="basso su"><div id="gag" role="group" aria-label="Gags" /></div>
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
          <button key={k} type="button" onClick={() => goTo?.(k)} aria-label={name} aria-current={(k === 'play' ? GAMES.some(([g]) => g === zone) : zone === k) || undefined}><span>{name}</span></button>
        ))}
      </nav>
    </div>
  )
}
