import { products } from '@/data/products'
import { useCartStore } from '@/store/cartStore'
import { trackGA4, gaItem, toMajor, trackTikTok, ttContent, trackUmami } from '@/lib/analytics'

// «Take it» nel negozio 3D di Zack: mette il capo nella borsa e la apre.
// Gli stessi eventi di ProductPage.handleAddToCart, coi centesimi in unita' maggiori.
export function putInBag(id, size) {
  const product = products.find((p) => p.id === id)
  if (!product) return
  const color = product.colors?.[0]?.id ?? null
  const price = product.sizes?.find((s) => s.id === size)?.price ?? product.price
  const { addItem, openCart } = useCartStore.getState()
  addItem(product, { size, color, frame: null, print: null })
  openCart()
  const value = toMajor(price)
  window.fbq?.('track', 'AddToCart', { content_ids: [product.id], content_name: product.name, content_type: 'product', value, currency: 'EUR' })
  window.pintrk?.('track', 'addtocart', { value, order_quantity: 1, currency: 'EUR' })
  trackGA4('add_to_cart', { currency: 'EUR', value, items: [gaItem(product, price, 1, { item_variant: [size, color].filter(Boolean).join(' / ') || undefined })] })
  trackTikTok('AddToCart', { currency: 'EUR', value, contents: [ttContent(product, price)] })
  trackUmami('add-to-cart', { product: product.id })
}
