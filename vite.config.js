import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, readdirSync, existsSync, statSync } from 'fs'
import path from 'path'
import { drop } from './src/data/drop.js'
import { classifyMockupColors, findBlankMockups } from './scripts/mockup-colors.js'
import { createImageOptimizer, optimizeProductImages, IMAGE_LITERAL } from './scripts/optimize-images.js'
import { isSocialAsset, mediaTypeOf } from './src/lib/socialAssets.js'

/**
 * Fields the storefront never reads — Etsy copy, Pinterest bookkeeping, Gelato
 * import leftovers. They make up roughly a third of admin-products.js and used to
 * ship inside the main bundle. Verified against every `src/` reference outside the
 * admin pages; add a field here only after checking it the same way.
 */
const ADMIN_ONLY_FIELDS = [
  'etsyTitle', 'etsyTags', 'etsyDescription', 'etsyImageAlts',
  'pinterestPins', 'pinterestPublishedImages', 'pinterestCaption',
  'instagramCaption', 'primaryKeywords', 'longTailKeywords',
  'gelatoCdnImages', 'imageAlts', 'printCost', 'neckLabelUrl',
  'adminManaged', 'excludedGelato',
]

const VIRTUAL_ID = 'virtual:storefront-products'
const SOCIAL_ID = 'virtual:social-assets'
const PRODUCTS_SOURCE = path.resolve(__dirname, 'src/data/admin-products.js')

// Un solo ottimizzatore per tutta la build (foto del negozio e asset social):
// una foto chiesta da due plugin si converte una volta. Null nel dev server.
const images = { optimize: null }
const setupImages = (config) => {
  if (config.command === 'build') images.optimize ??= createImageOptimizer({ publicDir: config.publicDir })
}

function readAdminProducts() {
  const raw = readFileSync(PRODUCTS_SOURCE, 'utf-8')
  const match = raw.match(/=\s*(\[[\s\S]*\])\s*$/)
  if (!match) throw new Error('[vite] could not parse admin-products.js')
  return JSON.parse(match[1])
}

/**
 * Serves admin-products.js to the storefront with the admin-only fields dropped.
 * In `vite build` it also swaps every storefront photo — catalog and drop heroes
 * in drop.js — for a light WebP copy (scripts/optimize-images.js). The dev
 * server keeps the originals.
 */
function storefrontProducts() {
  const dropSource = path.resolve(__dirname, 'src/data/drop.js')
  return {
    name: 'storefront-products',
    configResolved: setupImages,
    async transform(code, id) {
      const { optimize } = images
      if (!optimize || id.split('?')[0] !== dropSource) return null
      const emit = (asset) => this.emitFile(asset)
      const urls = [...new Set([...code.matchAll(IMAGE_LITERAL)].map((m) => m[1]))]
      const swapped = new Map(await Promise.all(urls.map(async (u) => [u, await optimize(u, emit)])))
      return { code: code.replace(IMAGE_LITERAL, (lit, u) => JSON.stringify(swapped.get(u))), map: null }
    },
    resolveId: (id) => (id === VIRTUAL_ID ? '\0' + VIRTUAL_ID : null),
    async load(id) {
      if (id !== '\0' + VIRTUAL_ID) return null
      this.addWatchFile(PRODUCTS_SOURCE)
      const visible = new Set([...(drop.current?.productIds || []), ...(drop.released || [])])
      const stripped = readAdminProducts()
        // I prodotti VAULT non sono nascosti via CSS: non entrano proprio nel bundle.
        .filter((product) => visible.has(product.id))
        .map((product) => {
          const out = { ...product }
          for (const field of ADMIN_ONLY_FIELDS) delete out[field]
          return out
        })
      // Colore dei mockup Gelato senza colore nel nome — letto dai pixel, qui
      // e non nel browser, cosi' la scheda prodotto sa gia' al primo paint
      // quali foto appartengono ai colori che non mostra.
      const publicDir = path.resolve(__dirname, 'public')
      // Foto che puntano a file inesistenti (o doppioni raw/locale dello
      // stesso file) fuori dal negozio: in scheda erano riquadri neri, simili
      // a un video vuoto (Umbreon, 23/10). Stessa normalizzazione per i lati.
      const RAW_PUBLIC = /^https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/main\/public/
      const local = (u) => (typeof u === 'string' ? u.replace(RAW_PUBLIC, '') : u)
      for (const product of stripped) {
        if (Array.isArray(product.images)) {
          const seen = new Set()
          product.images = product.images.map(local).filter((u) => {
            if (!u || seen.has(u)) return false
            seen.add(u)
            return !u.startsWith("/") || existsSync(path.join(publicDir, decodeURIComponent(u)))
          })
        }
        if (product.imageSides) {
          // Le chiavi dei lati possono puntare a un'altra cartella o a un URL
          // raw dello stesso file (prodotto rinominato): si riallineano ai path
          // di `images` per nome file, cosi' Front/Back si ritrovano.
          const name = (u) => String(u || '').split('?')[0].split('/').pop()
          const byName = new Map((product.images || []).map((u) => [name(u), u]))
          product.imageSides = Object.fromEntries(Object.entries(product.imageSides).map(([u, v]) => [byName.get(name(u)) ?? local(u), v]))

          // Foto Front/Back che non sono mockup: la scheda le mostra sotto il
          // lato giusto. Mai la copertina (hero), la lifestyle o il dettaglio:
          // hanno un posto loro. Il file deve esistere nel deploy.
          const taken = new Set([...(product.heroShots || []), product.heroImage, product.detailImage, ...(product.images || [])]
            .filter(Boolean).map(name))
          const sidePhotos = { front: [], back: [] }
          const seen = new Set()
          for (const [u, side] of Object.entries(product.imageSides)) {
            const n = name(u)
            if ((side !== 'front' && side !== 'back') || taken.has(n) || seen.has(n)) continue
            const found = [u, `/images/${product.id}/${n}`, `/images/${product.id}/generated/${n}`]
              .find((c) => typeof c === 'string' && c.startsWith('/') && existsSync(path.join(publicDir, decodeURIComponent(c))))
            if (!found) continue
            seen.add(n)
            sidePhotos[side].push(found)
          }
          product.sidePhotos = sidePhotos
          // Prodotto con i lati scelti: le foto AI (hf_…) senza lato non hanno
          // un posto in galleria, solo i mockup semplici e le foto B/F.
          const tagged = new Set(Object.keys(product.imageSides).map(name))
          product.images = (product.images || []).filter((u) => !(name(u).startsWith('hf_') && !tagged.has(name(u))))
        }
      }
      for (const product of stripped) {
        const imageColors = await classifyMockupColors(product, publicDir)
        if (Object.keys(imageColors).length) product.imageColors = imageColors
        // Fronti lisci importati da Gelato: la scheda mette al loro posto il
        // retro liscio col disegno sopra (public/prints, scripts/web-prints.js).
        const blank = await findBlankMockups(product, publicDir)
        if (blank.length) product.blankImages = blank
      }
      // Dopo classifyMockupColors, che legge i pixel dai file originali.
      const { optimize } = images
      if (optimize) {
        const emit = (asset) => this.emitFile(asset)
        await Promise.all(stripped.map((product) => optimizeProductImages(product, (u) => optimize(u, emit))))
      }
      return `export const adminProducts = ${JSON.stringify(stripped)}\n`
    },
  }
}

/** Nomi dei file nella cartella di un prodotto, compresa la sottocartella generated/. */
function productFiles(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name)
    if (!statSync(full).isDirectory()) out.push(name)
    else if (name === 'generated') for (const g of readdirSync(full)) out.push(`generated/${g}`)
  }
  return out
}

/**
 * Serves the per-product social assets to the admin pages (never the
 * storefront): every photo/video in public/images/<id>/ except the Gelato
 * mockup copies (src/lib/socialAssets.js). In `vite build` each photo also gets
 * a 240 px WebP thumbnail and a JPEG for Instagram (src/lib/optimizedImage.js);
 * the dev server points both at the original.
 */
function socialAssets() {
  let publicDir = path.resolve(__dirname, 'public')
  return {
    name: 'social-assets',
    configResolved(config) {
      setupImages(config)
      publicDir = config.publicDir
    },
    resolveId: (id) => (id === SOCIAL_ID ? '\0' + SOCIAL_ID : null),
    async load(id) {
      if (id !== '\0' + SOCIAL_ID) return null
      const { optimize } = images
      const emit = (asset) => this.emitFile(asset)
      const out = {}
      await Promise.all(readAdminProducts().map(async ({ id: productId }) => {
        const dir = path.join(publicDir, 'images', productId)
        if (!existsSync(dir)) return
        const names = productFiles(dir)
          .filter(isSocialAsset)
          // Prima i video (l'hero Kling), poi le foto in ordine di nome.
          .sort((a, b) => (mediaTypeOf(b) === 'video') - (mediaTypeOf(a) === 'video') || a.localeCompare(b))
        const assets = await Promise.all(names.map(async (name) => {
          const src = `/images/${productId}/${name.split('/').map(encodeURIComponent).join('/')}`
          const type = mediaTypeOf(name)
          if (type === 'video' || !optimize) return { src, type, thumb: src, jpg: type === 'image' ? src : null }
          const [thumb, jpg] = await Promise.all([optimize(src, emit, 'thumb'), optimize(src, emit, 'ig')])
          return { src, type, thumb, jpg }
        }))
        if (assets.length) out[productId] = assets
      }))
      return `export const socialAssets = ${JSON.stringify(out)}\n`
    },
  }
}

/**
 * Solo dev server: /prints/<id>/<lato>.webp, i disegni leggeri che in build
 * scrive scripts/web-prints.js (stessa scelta del file per lato). Senza, in
 * locale il trittico della scheda mostrava i mockup lisci senza disegno.
 */
function devPrints() {
  const RAW = /^https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/main\/public/
  const cache = new Map()
  return {
    name: 'dev-prints',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const m = /^\/prints\/([^/]+)\/(front|back)\.webp$/.exec(req.url.split('?')[0])
        if (!m) return next()
        try {
          const key = `${m[1]}/${m[2]}`
          if (!cache.has(key)) {
            const { mainSide } = await import('./src/lib/printSides.js')
            const p = readAdminProducts().find((x) => x.id === decodeURIComponent(m[1]))
            const main = p && mainSide(p)
            const url = main && (m[2] === main ? p.printFileUrl : p.altPrintFileUrl)
            const file = url && RAW.test(url) && path.join(server.config.publicDir, decodeURIComponent(url.replace(RAW, '')))
            if (!file || !existsSync(file)) { res.statusCode = 404; return res.end() }
            const { default: sharp } = await import('sharp')
            cache.set(key, await sharp(file).resize({ width: 900 }).webp({ quality: 82 }).toBuffer())
          }
          res.setHeader('Content-Type', 'image/webp')
          res.end(cache.get(key))
        } catch (err) {
          next(err)
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), storefrontProducts(), socialAssets(), devPrints()],
  // ffmpeg.wasm avvia un proprio worker: il pre-bundle di Vite lo rompe.
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'] },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
  },
  build: {
    rollupOptions: {
      output: {
        // Split the big, rarely-changing vendors into their own long-lived chunks
        // so a copy tweak doesn't force visitors to re-download React or Framer Motion.
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'react'
          // Full catalog + the share widget are admin-only; keep them in one chunk
          // that the storefront never requests.
          if (id.includes('src/data/products-full.js') || id.includes('src/data/admin-products.js')) return 'admin-catalog'
          return undefined
        },
      },
    },
  },
})
