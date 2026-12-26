import { useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { X, Plus, Minus } from 'lucide-react'
import { useCartStore } from '@/store/cartStore'
import { useZackWorld } from '@/lib/zackWorld'
import { livePriceFor } from '@/lib/cartPrice'
import { isZackProduct } from '@/lib/world'
import { products } from '@/data/products'
import { getDrop } from '../../../api/_lib/drop.js'
import { putInBag } from '@/lib/zackBag'
import Money from '@/components/Money'
import ZackEyes from '@/components/zack/ZackEyes'
import './zack-shop.css'

const cutout = (p, print) => (!isZackProduct(p) ? p.image : print === 'back' ? '/zack/vivo/capi/hoodie-dietro-stampa.webp' : `/zack/vivo/capi/${p.id}.webp`)
const GARMENTS = products.filter(isZackProduct)

// La borsa di Zack: lo stesso carrello di JAYL (cartStore), vestito come il suo
// mondo. JAYL tiene il suo CartDrawer.
export default function ZackBag() {
  const { items, isOpen, closeCart, removeItem, updateQuantity } = useCartStore()
  const goTo = useZackWorld((s) => s.goTo)
  const navigate = useNavigate()
  const shut = useRef(null)

  const cfg = getDrop()
  const count = items.reduce((n, i) => n + i.quantity, 0)
  const subtotal = items.reduce((sum, i) => sum + livePriceFor(i, cfg) * i.quantity, 0)
  const missing = GARMENTS.filter((g) => !items.some((i) => i.product.id === g.id))

  useEffect(() => {
    if (!isOpen) return
    const before = document.activeElement, { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    shut.current?.focus({ preventScroll: true })
    const onKey = (e) => { if (e.key === 'Escape') closeCart() }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
      before?.focus?.({ preventScroll: true })
    }
  }, [isOpen, closeCart])

  const toShop = () => { closeCart(); if (goTo) goTo('shop'); else navigate('/#shop') }

  return (
    <div className="zs zs-bag" data-open={isOpen} inert={isOpen ? undefined : ''}>
      <div className="velo" onClick={closeCart} aria-hidden="true" />
      <aside role="dialog" aria-modal="true" aria-label="Your bag">
        <header>
          <h2>Your bag{count > 0 && <sup>{count}</sup>}</h2>
          <button ref={shut} type="button" className="tondo" onClick={closeCart} aria-label="Close the bag"><X size={22} strokeWidth={2.2} /></button>
        </header>

        {items.length === 0 ? (
          <div className="vuota">
            {isOpen && <ZackEyes className="occhi" />}
            <p>Nothing in here.<br />He noticed.</p>
            <button type="button" className="pillola" onClick={toShop}>See the shop</button>
          </div>
        ) : (
          <>
            <div className="dentro">
              <ul>
                {items.map((i) => (
                  <li key={i.variantKey}>
                    <Link to={`/product/${i.product.id}${i.print ? `?side=${i.print}` : ''}`} onClick={closeCart} className="foto"><img src={cutout(i.product, i.print)} alt="" loading="lazy" /></Link>
                    <div className="riga">
                      <Link to={`/product/${i.product.id}${i.print ? `?side=${i.print}` : ''}`} onClick={closeCart}>{i.product.shortName || i.product.name}</Link>
                      <span className="costo"><Money cents={livePriceFor(i, cfg) * i.quantity} /></span>
                    </div>
                    <p>{[i.size && `Size ${i.size.toUpperCase()}`, i.color && i.color[0].toUpperCase() + i.color.slice(1), i.print && `${i.print === 'front' ? 'Front' : 'Back'} print`].filter(Boolean).join(', ')}</p>
                    <div className="riga">
                      <div className="quanti" role="group" aria-label={`${i.product.name}, how many`}>
                        <button type="button" onClick={() => updateQuantity(i.variantKey, i.quantity - 1)} aria-label="One less"><Minus size={16} strokeWidth={2.4} /></button>
                        <span aria-live="polite">{i.quantity}</span>
                        <button type="button" onClick={() => updateQuantity(i.variantKey, i.quantity + 1)} aria-label="One more"><Plus size={16} strokeWidth={2.4} /></button>
                      </div>
                      <button type="button" className="via" onClick={() => removeItem(i.variantKey)} aria-label={`Remove the ${i.product.name}`}>Remove</button>
                    </div>
                  </li>
                ))}
              </ul>
              {missing.length > 0 && (
                <div className="altri">
                  <h3>He also comes as</h3>
                  {missing.map((g) => (
                    <div key={g.id} className="altro">
                      <Link to={`/product/${g.id}`} onClick={closeCart}><img src={cutout(g)} alt="" loading="lazy" />{g.shortName}</Link>
                      <span className="costo"><Money cents={g.price} /></span>
                      <button type="button" className="aggiungi" onClick={() => putInBag(g.id, items.at(-1).size && g.sizes.some((s) => s.id === items.at(-1).size) ? items.at(-1).size : 'M')} aria-label={`Add the ${g.shortName}`}>Add</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <footer>
              <div className="riga totale"><span>Subtotal</span><Money cents={subtotal} /></div>
              <Link to="/checkout" onClick={closeCart} className="pillola">Checkout</Link>
              <p>Shipping is free, everywhere.</p>
            </footer>
          </>
        )}
      </aside>
    </div>
  )
}
