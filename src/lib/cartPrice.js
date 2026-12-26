import { basePriceFor } from '../../api/_lib/drop.js'

// Il carrello salvato tiene il prodotto com'era quando ci e' entrato: il prezzo
// si ricalcola ogni volta sulla configurazione di adesso, e non si riscrive mai.
export function livePriceFor(item, cfg) {
  const sizeObj  = item.product.sizes?.find((s) => s.id === item.size)
  const frameObj = item.product.frames?.find((f) => f.id === item.frame)
  return basePriceFor(item.product.id, sizeObj, item.product, cfg) + (frameObj?.price ?? 0)
}
