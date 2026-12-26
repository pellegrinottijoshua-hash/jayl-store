import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import { products } from '@/data/products'
import { useCartStore } from '@/store/cartStore'
import { useThemeStore } from '@/store/themeStore'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useDropStatus } from '@/hooks/useDropStatus'
import { trackGA4, gaItem, toMajor, trackTikTok, ttContent, trackUmami } from '@/lib/analytics'
import { isZackProduct } from '@/lib/world'
import { sidesFor, mainSide } from '@/lib/printSides'
import { galleryBaseFor } from '@/lib/productMedia'
import { sizeGuideFor, bySize } from '@/data/sizeGuides'
import { dropWindowState, LIVE } from '@/components/drop/dropWindowState'
import { getDrop, productState, capFor, basePriceFor, DROP } from '../../api/_lib/drop.js'
import Money from '@/components/Money'
import WasPrice from '@/components/WasPrice'
import '@/components/zack/zack-shop.css'

const ORDER = ['zack-the-duck-tee', 'zack-the-duck-crewneck', 'zack-the-duck-hoodie']
const LINEUP = products.filter(isZackProduct).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id))
const kindOf = (id) => id.split('-').at(-1)

// La scheda dei capi di Zack, nello stile della sua home: la parola grande
// dietro, il capo 3D appeso davanti (zack-world/capo.js: gira, guarda, cambia
// misura), poi le foto, le misure vere, le recensioni. JAYL tiene ProductPage.
export default function ZackProductPage({ product }) {
  const { addItem, openCart } = useCartStore()
  const setPageTheme = useThemeStore((s) => s.setPageTheme)
  const { status } = useDropStatus()
  const kind = kindOf(product.id), cfg = getDrop()

  const sizes = useMemo(() => [...(product.sizes || [])].sort(bySize), [product])
  const [size, setSize] = useState(() => (sizes.some((s) => s.id === 'M') ? 'M' : sizes[0]?.id))
  const color = product.colors?.[0]?.id ?? null
  const sides = sidesFor(product, color)
  const [side, setSide] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get('side')
    return sides.includes(asked) ? asked : sides[0] ?? null
  })
  const price = basePriceFor(product.id, sizes.find((s) => s.id === size), product, cfg)
  const guide = sizeGuideFor(product)

  // Un pezzo di un drop chiuso o finito il server lo rifiuta: qui si dice prima.
  const inDrop = productState(product.id, cfg) === DROP, cap = capFor(product.id, cfg)
  const sold = status?.products?.[product.id]
  const gone = inDrop && dropWindowState(cfg).state === LIVE && cap > 0 && (sold?.sold ?? 0) >= (sold?.cap ?? cap)
  const blocked = gone || (inDrop && dropWindowState(cfg).state !== LIVE)

  const photos = useMemo(() => galleryBaseFor(product).filter((u) => {
    const s = product.imageSides?.[u]
    return !/-(front|collar)-\d+\./.test(u) && !/gelato/.test(u) && (!s || !side || s === side)
  }).reverse(), [product, side]) // in archivio il capo da solo viene prima: qui prima chi lo porta

  // ── capo 3D ────────────────────────────────────────────────────────────────
  const stage = useRef(null), canvas = useRef(null), garment = useRef(null)
  const [alive, setAlive] = useState(false)
  useEffect(() => {
    let off = false
    import('@/zack-world/capo.js').then(({ appendi }) => {
      if (off) return
      garment.current = appendi(stage.current, canvas.current, kind)
      garment.current.taglia(size); garment.current.lato(side)
      if (import.meta.env.DEV) window.capo = garment.current
      setAlive(true)
    }).catch(() => {}) // senza WebGL resta la foto
    return () => { off = true; garment.current?.butta(); garment.current = null }
  }, [kind]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { garment.current?.taglia(size) }, [size])
  useEffect(() => { garment.current?.lato(side) }, [side])

  useEffect(() => { setPageTheme?.('light') }, [setPageTheme])

  // ── recensioni: le stesse di tutto il negozio ──────────────────────────────
  const [reviews, setReviews] = useState([])
  useEffect(() => {
    fetch(`/api/reviews?productId=${encodeURIComponent(product.id)}`)
      .then((r) => r.json()).then((d) => setReviews(d.reviews || [])).catch(() => {})
  }, [product.id])
  const own = reviews.filter((r) => !r.source || r.source === 'jayl')

  const url = window.location.origin + window.location.pathname
  const picture = `${window.location.origin}${product.image}`
  usePageMeta({
    title: product.seoTitle || product.name, subtitle: product.collection, description: product.description?.slice(0, 160),
    image: picture, url, type: 'product', priceAmount: (price / 100).toFixed(2), priceCurrency: 'EUR',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [{
        '@type': 'Product', name: product.name, description: product.description, image: [picture], brand: { '@type': 'Brand', name: 'JAYL' }, category: product.collection,
        ...(own.length ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: (own.reduce((s, r) => s + r.rating, 0) / own.length).toFixed(1), reviewCount: own.length } } : {}),
        offers: { '@type': 'Offer', priceCurrency: 'EUR', price: (price / 100).toFixed(2), availability: `https://schema.org/${blocked ? 'OutOfStock' : 'InStock'}`, url, seller: { '@type': 'Organization', name: 'JAYL' } },
      }, {
        '@type': 'BreadcrumbList',
        itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: 'https://zacktheduck.com' }, { '@type': 'ListItem', position: 2, name: product.name, item: url }],
      }],
    },
  })

  // Una visita = un evento, in unita' maggiori (i prezzi sono in centesimi).
  useEffect(() => {
    const p = basePriceFor(product.id, null, product, getDrop()), value = toMajor(p)
    window.fbq?.('track', 'ViewContent', { content_ids: [product.id], content_name: product.name, content_type: 'product', value, currency: 'EUR' })
    window.pintrk?.('track', 'pagevisit')
    trackGA4('view_item', { currency: 'EUR', value, items: [gaItem(product, p)] })
    trackTikTok('ViewContent', { currency: 'EUR', value, contents: [ttContent(product, p)] })
    trackUmami('view-product', { product: product.id })
  }, [product])

  const take = () => {
    if (blocked) return
    addItem(product, { size, color, frame: 'none', print: side && side !== mainSide(product) ? side : null })
    openCart()
    const value = toMajor(price)
    window.fbq?.('track', 'AddToCart', { content_ids: [product.id], content_name: product.name, content_type: 'product', value, currency: 'EUR' })
    window.pintrk?.('track', 'addtocart', { value, order_quantity: 1, currency: 'EUR' })
    trackGA4('add_to_cart', { currency: 'EUR', value, items: [gaItem(product, price, 1, { item_variant: [size, color].filter(Boolean).join(' / ') || undefined })] })
    trackTikTok('AddToCart', { currency: 'EUR', value, contents: [ttContent(product, price)] })
    trackUmami('add-to-cart', { product: product.id })
  }

  // Il bottone resta a portata di pollice quando quello vero esce dallo schermo.
  const buy = useRef(null)
  const [away, setAway] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => setAway(!e.isIntersecting && e.boundingClientRect.top < 0))
    o.observe(buy.current)
    return () => o.disconnect()
  }, [])

  // ── foto ───────────────────────────────────────────────────────────────────
  const strip = useRef(null)
  const [big, setBig] = useState(null)
  const slide = (d) => strip.current.scrollBy({ left: d * strip.current.clientWidth * 0.7, behavior: 'smooth' })
  useEffect(() => { strip.current?.scrollTo({ left: 0 }) }, [side])
  useEffect(() => {
    if (big === null) return
    const onKey = (e) => {
      if (e.key === 'Escape') setBig(null)
      if (e.key === 'ArrowRight') setBig((i) => (i + 1) % photos.length)
      if (e.key === 'ArrowLeft') setBig((i) => (i + photos.length - 1) % photos.length)
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey) }
  }, [big, photos.length])

  return (
    <div className="zs zs-scheda">
      <section className="primo">
        <h1 style={{ '--n': product.shortName.length }}><span className="sr-only">Zack the Duck </span>{product.shortName}</h1>
        <div className="scena" ref={stage} data-viva={alive}>
          <img src={`/zack/vivo/capi/${product.id}.webp`} alt={product.altText || product.name} />
          <canvas ref={canvas} aria-hidden="true" />
        </div>
        <p className="dice">{product.description}</p>

        <div className="compra">
          <p className="prezzo"><Money cents={price} /> <WasPrice was={product.compareAtPrice} now={price} /></p>
          {sides.length > 1 && (
            <div className="scelta" role="group" aria-label="Print">
              <span>Print</span>
              {['front', 'back'].filter((s) => sides.includes(s)).map((s) => <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)}>{s === 'front' ? 'Front' : 'Back'}</button>)}
            </div>
          )}
          <div className="scelta" role="group" aria-label="Size">
            <span>Size</span>
            {sizes.map((s) => <button key={s.id} type="button" aria-pressed={size === s.id} onClick={() => setSize(s.id)}>{s.label}</button>)}
          </div>
          <button ref={buy} type="button" className="pillola" onClick={take} disabled={blocked}>{gone ? 'Sold out' : blocked ? 'Back soon' : 'Take it'}</button>
          <p className="nota">Ships free, everywhere. Allow one to two weeks.</p>
        </div>

        <nav className="fila" aria-label="The other clothes">
          {LINEUP.map((p) => <Link key={p.id} to={`/product/${p.id}`} aria-current={p.id === product.id ? 'page' : undefined}>{p.shortName}</Link>)}
        </nav>
      </section>

      <section className="foto" aria-label="Photos">
        <div className="testa">
          <h2>On people</h2>
          <div className="frecce">
            <button type="button" className="tondo" onClick={() => slide(-1)} aria-label="Previous photos"><ArrowLeft size={22} strokeWidth={2.2} /></button>
            <button type="button" className="tondo" onClick={() => slide(1)} aria-label="More photos"><ArrowRight size={22} strokeWidth={2.2} /></button>
          </div>
        </div>
        <div className="striscia" ref={strip}>
          {photos.map((u, i) => (
            <button key={u} type="button" onClick={() => setBig(i)} aria-label={`Photo ${i + 1} of ${photos.length}, open it large`}><img src={u} alt="" loading="lazy" draggable={false} /></button>
          ))}
        </div>
      </section>

      <section className="fatti">
        <div>
          <h2>What it is</h2>
          <ul>{product.details?.map((d) => <li key={d}>{d}</li>)}</ul>
        </div>
        {guide && (
          <div>
            <h2>Size, measured flat</h2>
            <table>
              <thead><tr><th scope="col">Size</th>{guide.cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
              <tbody>
                {guide.rows.map(([id, ...n]) => (
                  <tr key={id} data-mia={id === size}><th scope="row">{id}</th>{n.map((v, i) => <td key={guide.cols[i]}>{v} {guide.unit}</td>)}</tr>
                ))}
              </tbody>
            </table>
            {guide.notes?.map((n) => <p key={n}>{n}</p>)}
          </div>
        )}
        <div>
          <h2>Getting to you</h2>
          <p>Printed when you order it, in the print shop nearest to you. That takes 2 to 4 working days. Then it ships, free, wherever you are: usually 3 to 7 more.</p>
          <p>If it arrives damaged or wrong, you have 30 days to tell us and we fix it. A size that does not fit is not a return, so check the table first. <Link to="/returns">Returns</Link>, <Link to="/shipping">shipping</Link>, <Link to="/contact">contact</Link>.</p>
        </div>
      </section>

      <Reviews product={product} reviews={reviews} />

      <div className="pollice" data-su={away} inert={away ? undefined : ''}>
        <img src={`/zack/vivo/capi/${product.id}.webp`} alt="" />
        <span><b>{product.shortName}</b> {size}{sides.length > 1 && `, ${side}`}</span>
        <button type="button" className="pillola" onClick={take} disabled={blocked}>{blocked ? 'Gone' : <>Take it, <Money cents={price} /></>}</button>
      </div>

      {big !== null && (
        <div className="grande" role="dialog" aria-modal="true" aria-label="Photo" onClick={() => setBig(null)}>
          <img src={photos[big]} alt={product.altText || product.name} onClick={(e) => { e.stopPropagation(); setBig((big + 1) % photos.length) }} />
          <button type="button" className="tondo" autoFocus onClick={() => setBig(null)} aria-label="Close the photo"><X size={24} strokeWidth={2.2} /></button>
        </div>
      )}
    </div>
  )
}

function Reviews({ product, reviews }) {
  const [open, setOpen] = useState(false)
  const [state, setState] = useState('') // '' | sending | sent | il messaggio d'errore
  const [rating, setRating] = useState(5)
  const send = async (e) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setState('sending')
    try {
      const res = await fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId: product.id, author: f.get('author'), rating, body: f.get('body') }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'It did not go through. Try again.')
      setState('sent'); setOpen(false)
    } catch (err) { setState(err.message) }
  }
  return (
    <section className="voci">
      <h2>What people say</h2>
      {reviews.length === 0 && <p>Nothing yet. Zack has not asked.</p>}
      <ul>
        {reviews.map((r) => (
          <li key={r.id || r.body}><p>{r.body}</p><span>{r.author}, {r.rating} out of 5{r.source && r.source !== 'jayl' ? `, on ${r.source[0].toUpperCase()}${r.source.slice(1)}` : ''}</span></li>
        ))}
      </ul>
      {state === 'sent' && <p role="status">Received. It shows up here once we have read it.</p>}
      {open ? (
        <form onSubmit={send}>
          <div className="scelta" role="group" aria-label="Rating"><span>Out of 5</span>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={rating === n} onClick={() => setRating(n)}>{n}</button>)}</div>
          <label>Name<input name="author" required maxLength={60} autoComplete="given-name" /></label>
          <label>Your words<textarea name="body" required rows={4} maxLength={1000} /></label>
          {state && state !== 'sending' && <p role="alert">{state}</p>}
          <button type="submit" className="pillola" disabled={state === 'sending'}>{state === 'sending' ? 'Sending' : 'Send it'}</button>
        </form>
      ) : state !== 'sent' && <button type="button" className="scrivi" onClick={() => setOpen(true)}>Write one</button>}
    </section>
  )
}
