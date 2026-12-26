import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ShoppingBag, Menu, X, Music2 } from 'lucide-react'
import { useCartStore } from '@/store/cartStore'
import { InstagramIcon, TikTokIcon, YouTubeIcon } from '@/components/layout/Navbar'
import JaylMark from '@/components/JaylMark'
import ZackEyes from '@/components/zack/ZackEyes'
import { ZACK_SOCIAL, JAYL_HOME, Z, isExternal } from '@/lib/world'
import { cn } from '@/lib/utils'
import { toggleSong, useSongPlaying } from '@/lib/zackSong'
import { useZackWorld, ZACK_ZONES } from '@/lib/zackWorld'


const ICONS = { instagram: InstagramIcon, youtube: YouTubeIcon, tiktok: TikTokIcon }

// Al clic su un social: schermo nero (come la porta JAYL), Zack guarda in
// camera e fa l'occhiolino veloce dal lato del clic, poi si apre il link.
// Se il browser blocca la finestra nuova, si apre nella stessa.
function SocialWink({ href, eye, onDone }) {
  const eyes = useRef(null)
  useEffect(() => {
    let t1, t2
    const raf = requestAnimationFrame(() => {
      const ms = eyes.current?.wink(eye, { style: 'A', lead: 80 }) ?? 0
      t1 = setTimeout(() => {
        const w = window.open(href, '_blank')
        if (w) w.opener = null; else window.location.href = href
        t2 = setTimeout(onDone, 120)
      }, Math.max(0, ms - 40))
    })
    return () => { cancelAnimationFrame(raf); clearTimeout(t1); clearTimeout(t2) }
  }, [href, eye, onDone])
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center zk-door" style={{ background: Z.black }} onClick={onDone}>
      <ZackEyes ref={eyes} className="w-[72vw] max-w-[520px] h-auto" />
    </div>,
    document.body
  )
}

// lit: la chiave del social che in questo momento si accende d'oro (header).
export function ZackSocials({ size = 15, className, lit }) {
  const [winking, setWinking] = useState(null)
  const done = useCallback(() => setWinking(null), [])
  const onClick = (e, href) => {
    // Cmd/Ctrl-clic, tasto centrale, movimento ridotto: il link e basta.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    e.preventDefault()
    setWinking({ href, eye: e.clientX < window.innerWidth / 2 ? 0 : 1 })
  }
  return (
    <div className={cn('flex items-center', className)}>
      {ZACK_SOCIAL.map(({ key, label, href }) => {
        const Icon = ICONS[key]
        return (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer"
            onClick={(e) => onClick(e, href)}
            aria-label={`Zack the Duck on ${label}`}
            className={cn('transition-opacity duration-200 opacity-70 hover:opacity-100', lit === key && 'zk-glint-once')}
            style={{ color: Z.cream }}>
            <Icon size={size} />
          </a>
        )
      })}
      {winking && <SocialWink href={winking.href} eye={winking.eye} onDone={done} />}
    </div>
  )
}

/**
 * La porta verso il negozio JAYL. Gli occhi di Zack si chiudono (un battito
 * lungo), si apre il negozio JAYL (jayl.store). Niente Pokémon qui: solo il segno JAYL.
 */
export function JaylDoor({ className, children, onEnter }) {
  const navigate = useNavigate()
  const [closing, setClosing] = useState(false)
  const go = (e) => {
    e.preventDefault()
    onEnter?.()
    // Su zacktheduck.com la porta e' jayl.store: pagina nuova, la tendina
    // resta chiusa finche' il browser cambia sito.
    const open = () => isExternal(JAYL_HOME) ? window.location.assign(JAYL_HOME) : navigate(JAYL_HOME)
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return open()
    setClosing(true)
    setTimeout(() => { open(); if (!isExternal(JAYL_HOME)) setTimeout(() => setClosing(false), 120) }, 520)
  }
  return (
    <>
      <a href={JAYL_HOME} onClick={go} className={className}>{children}</a>
      {closing && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center zk-door" style={{ background: Z.black }}>
          <img src="/zack/zack-simbolo.svg" alt="" className="w-[56vw] max-w-[420px] zk-door-eyes" />
        </div>,
        document.body
      )}
    </>
  )
}

// Chi si accende d'oro, uno alla volta: la scritta, poi Instagram, YouTube e
// TikTok, ognuno 3-4 s (a caso) dopo il precedente, poi si ricomincia.
const GOLD_TURNS = ['logo', 'instagram', 'youtube', 'tiktok']
function useGoldTurn() {
  const [lit, setLit] = useState(null)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let i = 0, t
    const next = () => {
      setLit(GOLD_TURNS[i % GOLD_TURNS.length]); i += 1
      t = setTimeout(() => { setLit(null); t = setTimeout(next, 3000 + Math.random() * 1000 - 1300) }, 1300)
    }
    t = setTimeout(next, 2500)
    return () => clearTimeout(t)
  }, [])
  return lit
}

// L'header di Zack, sul panna: nella home 3D (src/pages/ZackWorldPage.jsx) porta
// alle tappe del mondo, sulle altre pagine torna alla home in quel punto.
function WorldHeader({ world, count, song, onMenu, onCart }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const here = useZackWorld((s) => s.zone)
  const walk = useZackWorld((s) => s.goTo)
  const zone = world ? here : pathname.startsWith('/product/') ? 'shop' : null
  const goTo = world ? walk : (z) => navigate(z === 'zack' ? '/' : `/#${z}`)
  const link = 'font-bold text-[14px] sm:text-[15px] py-2.5 px-0.5 border-b-[3px] transition-colors'
  const to = (z, label, cls, at = [z]) => (
    <button key={z} type="button" onClick={() => goTo?.(z)} aria-current={at.includes(zone) || undefined}
      className={cn(link, at.includes(zone) ? 'border-current' : 'border-transparent', cls)}>{label}</button>
  )
  return (
    <header className="fixed top-0 left-0 right-0 z-50 font-sans pointer-events-none [&_a]:pointer-events-auto [&_button]:pointer-events-auto" style={world ? { color: Z.black, filter: 'drop-shadow(0 0 2px #FDEDD6) drop-shadow(0 0 3px #FDEDD6)' } : { color: Z.black, background: '#FDEDD6' }}>
      <div className="flex items-center justify-between px-1.5 min-[360px]:px-3 sm:px-8 h-14">
        <div className="flex items-center gap-0.5 min-[360px]:gap-2 sm:gap-5">
          <button onClick={onMenu} aria-label="Open menu" className="p-2.5 transition-opacity hover:opacity-60"><Menu size={21} strokeWidth={2.2} /></button>
          {to('zack', 'Zack', 'font-black')}
        </div>
        <nav aria-label="Main" className="flex items-center gap-1.5 min-[360px]:gap-3 sm:gap-7">
          {ZACK_ZONES.map(([z, label, wide, at]) => to(z, label, wide && 'hidden sm:block', at))}
          <button type="button" onClick={() => goTo?.('shop')} aria-current={zone === 'shop' || undefined}
            className="font-bold text-[14px] sm:text-[15px] rounded-full px-3.5 min-[360px]:px-5 h-10 transition-colors text-[#FDEDD6] bg-[#111111] hover:bg-[#C4A35A] hover:text-[#111111]">Shop</button>
          <button type="button" onClick={toggleSong} aria-pressed={song} className="hidden sm:block p-2.5 transition-opacity hover:opacity-60"
            aria-label={song ? 'Stop the Zack the Duck theme song' : 'Play the Zack the Duck theme song'}>
            {song ? <X size={18} strokeWidth={2.2} /> : <Music2 size={18} strokeWidth={2.2} />}
          </button>
          <button onClick={onCart} className="relative p-2.5 transition-opacity hover:opacity-60" aria-label={`Cart — ${count} item${count !== 1 ? 's' : ''}`}>
            <ShoppingBag size={20} strokeWidth={2.2} />
            {count > 0 && (
              <span className="absolute top-0.5 right-0.5 w-4 h-4 text-[10px] font-bold rounded-full flex items-center justify-center leading-none"
                style={{ backgroundColor: Z.gold }}>{count > 9 ? '9+' : count}</span>
            )}
          </button>
        </nav>
      </div>
    </header>
  )
}

export default function ZackNavbar({ world = false, old = false }) {
  const { items, toggleCart } = useCartStore()
  const lit = useGoldTurn()
  const song = useSongPlaying()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const count = items.reduce((s, i) => s + i.quantity, 0)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [open])

  const close = () => setOpen(false)

  return (
    <>
      {!old ? <WorldHeader world={world} count={count} song={song} onMenu={() => setOpen(true)} onCart={toggleCart} /> : (
      <header className="fixed top-0 left-0 right-0 z-50">
        <div className="w-full h-6 flex items-center justify-center" style={{ background: '#0a0a0a' }}>
          <p className="font-sans font-light text-[9px] uppercase select-none pl-[0.32em]" style={{ letterSpacing: '0.32em', color: Z.gold }}>
            Free worldwide shipping
          </p>
        </div>

        <div className={cn('h-14 grid grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-8 transition-colors duration-300',
          scrolled && 'backdrop-blur-md')}
          style={{ background: scrolled ? 'rgba(17,17,17,0.88)' : 'transparent' }}>

          {/* Sinistra: hamburger + social */}
          <div className="flex items-center gap-4">
            <button onClick={(e) => { window.dispatchEvent(new CustomEvent('zk-eyes', { detail: { look: [e.clientX, e.clientY], react: 'scettico', ms: 900 } })); setOpen(true) }} aria-label="Open menu" style={{ color: Z.cream }}
              className="transition-opacity hover:opacity-70">
              <Menu size={20} strokeWidth={1.5} />
            </button>
            <ZackSocials size={15} className="gap-3" lit={lit} />
          </div>

          {/* Centro: la scritta */}
          <Link to="/" aria-label="Zack the Duck — Home" className="block">
            <span role="img" aria-label="Zack the Duck" className={cn('zk-sheen h-9 sm:h-10', lit === 'logo' && 'is-lit')}
              style={{ aspectRatio: '876 / 438' }} />
          </Link>

          {/* Destra: la sigla di Zack, poi il carrello */}
          <div className="flex justify-end items-center gap-4">
            <button type="button" onClick={toggleSong} aria-pressed={song}
              aria-label={song ? 'Stop the Zack the Duck theme song' : 'Play the Zack the Duck theme song'}
              className="w-7 h-7 rounded-full flex items-center justify-center transition-colors"
              style={{ color: song ? Z.black : Z.gold, background: song ? Z.gold : 'transparent', border: '1px solid rgba(196,163,90,0.5)' }}>
              {song ? <span className="zk-eq" aria-hidden><span /><span /><span /></span> : <Music2 size={13} strokeWidth={1.8} />}
            </button>
            <button onClick={toggleCart} className="relative transition-opacity hover:opacity-70" style={{ color: Z.cream }}
              aria-label={`Cart — ${count} item${count !== 1 ? 's' : ''}`}>
              <ShoppingBag size={19} strokeWidth={1.5} />
              {count > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 text-black text-2xs font-bold rounded-full flex items-center justify-center leading-none"
                  style={{ backgroundColor: Z.gold }}>
                  {count > 9 ? '9+' : count}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>
      )}

      {/* Menu a tutto schermo */}
      <div className={cn('fixed inset-0 z-[60] flex flex-col transition-opacity duration-300',
        open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none')}
        style={{ background: Z.black }} aria-hidden={!open}>
        <div className="flex items-center justify-between px-5 h-20">
          <img src="/zack/zack-simbolo.svg" alt="" className="h-8 w-auto" />
          <button onClick={close} aria-label="Close menu" style={{ color: Z.cream }}><X size={22} strokeWidth={1.5} /></button>
        </div>

        <nav className="flex-1 flex flex-col justify-center px-8 gap-5">
          {[
            { label: 'Tee', to: '/product/zack-the-duck-tee' },
            { label: 'Hoodie', to: '/product/zack-the-duck-hoodie' },
            { label: 'Crewneck', to: '/product/zack-the-duck-crewneck' },
          ].map(({ label, to }) => (
            <Link key={label} to={to} onClick={close}
              className="font-sans font-bold uppercase leading-none transition-colors"
              style={{ color: Z.cream, fontSize: 'clamp(2.2rem, 9vw, 3.6rem)', letterSpacing: '-0.01em' }}
              onMouseEnter={(e) => { e.currentTarget.style.color = Z.gold }}
              onMouseLeave={(e) => { e.currentTarget.style.color = Z.cream }}>
              {label}
            </Link>
          ))}

          {/* La porta verso JAYL: stessa famiglia di caratteri, in oro, col segno JAYL. */}
          <div className="h-px w-16 mt-3" style={{ background: Z.gold, opacity: 0.35 }} />
          <JaylDoor onEnter={close}
            className="flex items-center gap-3 font-sans font-bold uppercase leading-none transition-opacity hover:opacity-75"
          >
            <span style={{ color: Z.gold, fontSize: 'clamp(1.4rem, 6vw, 2.2rem)', letterSpacing: '-0.01em' }}>What else?</span>
            <JaylMark size={30} style={{ color: Z.gold }} title="JAYL" />
          </JaylDoor>

          <div className="flex flex-wrap gap-x-5 gap-y-3 mt-6 font-sans text-xs uppercase" style={{ letterSpacing: '0.18em', color: 'rgba(245,240,232,0.55)' }}>
            <Link to="/track" onClick={close}>Track order</Link>
            <Link to="/shipping" onClick={close}>Shipping</Link>
            <Link to="/contact" onClick={close}>Contact</Link>
            <Link to="/returns" onClick={close}>Returns</Link>
            <Link to="/terms" onClick={close}>Terms</Link>
            <Link to="/privacy" onClick={close}>Privacy</Link>
          </div>
        </nav>

        <div className="px-8 pb-10">
          <ZackSocials size={20} className="gap-6" />
        </div>
      </div>
    </>
  )
}
