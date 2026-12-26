import { applyCors } from './_lib/cors.js'
import { put, del as blobDel, get as blobGet } from '@vercel/blob'
import { handleUpload } from '@vercel/blob/client'
import { decodeItemsFromMetadata } from './_lib/catalog.js'
import { sendEmail, buildAbandonedCartEmail } from './_lib/email.js'
import { ghGet, ghPut } from './_lib/github.js'
import { DROP_CONFIG_PATH, serializeDropConfig, parseDropConfig, validateDropConfig } from './_lib/drop-config.js'
import { pickDueDrop, promoteDrop, archiveDrop, systemDrop } from './_lib/drop-schedule.js'
import { adminProducts as catalogo } from '../src/data/admin-products.js'
import { SOCIAL_LINKS_PATH, sanitizeSocialLinks, serializeSocialLinks } from './_lib/social-links.js'

const GITHUB_OWNER       = 'pellegrinottijoshua-hash'
const GITHUB_REPO        = 'jayl-store'
const GITHUB_BRANCH      = 'main'
const ADMIN_PRODUCTS_PATH    = 'src/data/admin-products.js'
const ADMIN_COLLECTIONS_PATH = 'src/data/admin-collections.js'
const GENERATE_PROMPTS_PATH  = 'src/data/generate-prompts.js'
const PERSONAS_PATH          = 'src/data/personas.json'
const CONTENT_QUEUE_PATH     = 'src/data/content-queue.json'
const ASSETS_PATH            = 'src/data/assets.json'
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD

// ── GitHub helpers ────────────────────────────────────────────────────────────

async function ghDelete(path, sha, message, token) {
  const url = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodeURIComponent(path)}`
  const res = await fetch(url, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify({ message, sha, branch: GITHUB_BRANCH }),
  })
  if (!res.ok) throw new Error(`GitHub DELETE ${path}: ${res.status}`)
  return res.json()
}

// ── Video manifest helpers ────────────────────────────────────────────────────
// Blob-stored videos can't be listed from the GitHub directory tree.
// We maintain a small JSON file per product: public/images/{id}/_videos.json
// each entry: { url, name, path, isVideo: true }

const VIDEOS_MANIFEST_FILENAME = '_videos.json'

async function readVideosManifest(productId, token) {
  const path = `public/images/${productId}/${VIDEOS_MANIFEST_FILENAME}`
  try {
    const file = await ghGet(path, token)
    const content = Buffer.from(file.content, 'base64').toString('utf-8')
    return { entries: JSON.parse(content), sha: file.sha }
  } catch {
    return { entries: [], sha: null }
  }
}

async function writeVideosManifest(productId, entries, sha, token) {
  const path = `public/images/${productId}/${VIDEOS_MANIFEST_FILENAME}`
  await ghPut(path, JSON.stringify(entries, null, 2), sha, `admin: update videos manifest for ${productId}`, token)
}

async function addToVideosManifest(productId, asset, token) {
  const { entries, sha } = await readVideosManifest(productId, token)
  if (!entries.find(e => e.url === asset.url)) entries.push(asset)
  await writeVideosManifest(productId, entries, sha, token)
}

// ── Admin products helpers ────────────────────────────────────────────────────

/**
 * Legge il catalogo. LANCIA se non riesce a leggerlo davvero — non ritorna
 * mai un catalogo vuoto per "non ho potuto leggere".
 *
 * Questa funzione ritornava `{ products: [], sha }` su ogni lettura non
 * riuscita, e quel valore è indistinguibile da "il catalogo è legittimamente
 * vuoto". Ogni chiamante ci costruisce sopra la lista che riscriverà: un
 * catalogo vuoto letto per errore diventa un catalogo vuoto SCRITTO, e con lo
 * sha valido che la Contents API restituisce anche sopra il MB (vedi ghGet)
 * la scrittura riesce. L'8 settembre 2026 è costato 40 prodotti su 43 senza un
 * errore in nessun log.
 *
 * Ora un fallimento resta un fallimento: il chiamante risponde 500 e l'admin
 * riprova. Un salvataggio rifiutato è un fastidio; un salvataggio che riesce
 * cancellando il catalogo è la fine del negozio.
 */
async function readAdminProducts(token) {
  const file = await ghGet(ADMIN_PRODUCTS_PATH, token)
  const content = Buffer.from(file.content || '', 'base64').toString('utf8')

  // Vuoto con size > 0 = ghGet non ha potuto risolvere il contenuto. Non è un
  // catalogo vuoto, è una lettura fallita che si traveste da catalogo vuoto.
  if (!content.trim()) {
    throw new Error(`${ADMIN_PRODUCTS_PATH}: letto vuoto (size ${file.size}) — lettura non riuscita, salvataggio annullato`)
  }

  const match = content.match(/export const adminProducts = (\[[\s\S]*\])/)
  if (!match) {
    throw new Error(`${ADMIN_PRODUCTS_PATH}: nessun array adminProducts nel sorgente — salvataggio annullato`)
  }

  const products = JSON.parse(match[1])
  if (!Array.isArray(products)) {
    throw new Error(`${ADMIN_PRODUCTS_PATH}: adminProducts non è un array — salvataggio annullato`)
  }
  return { products, sha: file.sha, previousCount: products.length }
}

/**
 * Scrive il catalogo, rifiutando le scritture che lo svuotano.
 *
 * Ultima rete prima di un file che è, letteralmente, tutto il negozio: SEO,
 * immagini, print file, varianti, prezzi di 45 prodotti costruiti in mesi.
 * Nessuna azione dell'admin rimuove più di un prodotto alla volta
 * (delete-product), quindi una scrittura che ne toglie due o più non è una
 * modifica: è un bug a monte, e va fermata qui invece di essere committata.
 *
 * `previousCount` arriva da readAdminProducts, cioè da ciò che era davvero sul
 * repo un istante prima — non da un conteggio che il client può sbagliare.
 */
async function writeAdminProducts(products, sha, message, token, previousCount = null) {
  if (!Array.isArray(products)) throw new Error('writeAdminProducts: products deve essere un array')

  if (previousCount != null && products.length < previousCount - 1) {
    throw new Error(
      `Scrittura del catalogo RIFIUTATA: passerebbe da ${previousCount} a ${products.length} prodotti. ` +
      `Nessuna azione admin ne rimuove più di uno alla volta — è un bug di lettura, non una modifica. ` +
      `Il catalogo su GitHub non è stato toccato.`,
    )
  }

  const content = `// This file is managed by the JAYL admin panel. Do not edit manually.\nexport const adminProducts = ${JSON.stringify(products, null, 2)}\n`
  return ghPut(ADMIN_PRODUCTS_PATH, content, sha, message, token)
}

// ── Gelato mockup localizer ─────────────────────────────────────────────────
// Gelato standard mockups come back as presigned S3 URLs (…amazonaws.com…?X-Amz-…)
// that 403 after ~24h, leaving blank galleries. Whenever a product is saved we
// download any such URL into the repo and swap it for a committed local path, so
// images[] never persists an expiring URL. Non-expiring entries pass through.
const isExpiringGelatoUrl = (u) =>
  typeof u === 'string' && /amazonaws\.com/i.test(u) && /[?&]X-Amz-/i.test(u)

async function localizeGelatoMockups(productId, productTitle, images, token) {
  if (!Array.isArray(images) || !images.some(isExpiringGelatoUrl)) return images
  if (!/^[a-zA-Z0-9_-]+$/.test(productId)) return images

  const titleSlug = (productTitle || productId)
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 45)

  let n = 0
  const out = []
  for (const entry of images) {
    if (!isExpiringGelatoUrl(entry)) { out.push(entry); continue }
    try {
      const imgRes = await fetch(entry)
      if (!imgRes.ok) { out.push(entry); continue }   // already expired — leave as-is
      const buf = Buffer.from(await imgRes.arrayBuffer())
      const ct  = imgRes.headers.get('content-type') || 'image/jpeg'
      const ext = ct.split('/')[1]?.split(';')[0]?.replace('jpeg', 'jpg') || 'jpg'
      n += 1
      const filename = `${titleSlug}-gelato-${String(n).padStart(2, '0')}.${ext}`
      const filePath = `public/images/${productId}/${filename}`
      let existingSha = null
      try { const ex = await ghGet(filePath, token); existingSha = ex.sha } catch {}
      await ghPut(filePath, buf, existingSha,
        `admin: localize gelato mockup ${filename} for ${productId}`, token)
      out.push(`/images/${productId}/${filename}`)
    } catch (e) {
      console.warn(`[admin] localizeGelatoMockups: ${e.message}`)
      out.push(entry)   // never lose the image reference if download/commit fails
    }
  }
  return out
}

// ── Admin collections helpers ─────────────────────────────────────────────────

async function readAdminCollections(token) {
  try {
    const file = await ghGet(ADMIN_COLLECTIONS_PATH, token)
    const content = Buffer.from(file.content, 'base64').toString('utf8')
    const match = content.match(/export const adminCollections = (\[[\s\S]*\])/)
    if (!match) return { collections: [], sha: file.sha }
    return { collections: JSON.parse(match[1]), sha: file.sha }
  } catch {
    return { collections: [], sha: null }
  }
}

async function writeAdminCollections(collections, sha, message, token) {
  const content = `// This file is managed by the JAYL admin panel. Do not edit manually.\nexport const adminCollections = ${JSON.stringify(collections, null, 2)}\n`
  return ghPut(ADMIN_COLLECTIONS_PATH, content, sha, message, token)
}

// ── Personas helpers ──────────────────────────────────────────────────────────

async function readPersonas(token) {
  try {
    const file = await ghGet(PERSONAS_PATH, token)
    return { personas: JSON.parse(Buffer.from(file.content, 'base64').toString('utf-8')), sha: file.sha }
  } catch {
    return { personas: [], sha: null }
  }
}

async function writePersonas(personas, sha, message, token) {
  return ghPut(PERSONAS_PATH, JSON.stringify(personas, null, 2) + '\n', sha, message, token)
}

// ── Content Queue helpers ─────────────────────────────────────────────────────

async function readQueue(token) {
  try {
    const file = await ghGet(CONTENT_QUEUE_PATH, token)
    return { items: JSON.parse(Buffer.from(file.content, 'base64').toString('utf-8')), sha: file.sha }
  } catch {
    return { items: [], sha: null }
  }
}

async function writeQueue(items, sha, message, token) {
  return ghPut(CONTENT_QUEUE_PATH, JSON.stringify(items, null, 2) + '\n', sha, message, token)
}

// ── Asset Gallery helpers ─────────────────────────────────────────────────────

async function readAssets(token) {
  try {
    const file = await ghGet(ASSETS_PATH, token)
    return { assets: JSON.parse(Buffer.from(file.content, 'base64').toString('utf-8')), sha: file.sha }
  } catch {
    return { assets: [], sha: null }
  }
}

async function writeAssets(assets, sha, message, token) {
  return ghPut(ASSETS_PATH, JSON.stringify(assets, null, 2) + '\n', sha, message, token)
}

// ── Handler ───────────────────────────────────────────────────────────────────

/**
 * Download a blob the admin just staged, as base64.
 *
 * The Blob store is PRIVATE, so a plain fetch(blobUrl) gets a 401 — the url is
 * not publicly readable. Uploads must be made with access:'private' (a 'public'
 * upload is rejected outright with "Cannot use public access on a private
 * store"), and read back through the SDK with the read-write token.
 *
 * These blobs are pure staging: the caller copies the bytes into the repo via
 * the GitHub Contents API and then deletes the blob.
 */
async function blobToBase64(blobUrl, label) {
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN
  if (!blobToken) throw new Error('BLOB_READ_WRITE_TOKEN not configured on server')

  // The delete moved into `finally`, deliberately unconditional. It used to run
  // only after a successful download+decode, on the last line of the happy
  // path — so a throw ANYWHERE above it (blobGet failing, the stream erroring
  // mid-read) left the blob behind at its pathname forever. That is exactly
  // what stranded Entei's 13.8 MB print file: the upload PUT to Blob succeeded,
  // this function threw before reaching its old cleanup line (the site was
  // mid-incident from the admin-products.js catalog bug at the same moment),
  // and every retry after that hit the SAME pathname with nothing to clear it.
  //
  // These blobs are pure staging (see the file-level comment above): nothing
  // downstream ever reads one a second time, success or failure, so deleting
  // unconditionally here cannot lose data — it can only stop losing a
  // pathname. Paired with `allowOverwrite: true` on the client token
  // (onBeforeGenerateToken below, not a header on the PUT anymore — see
  // src/lib/blobDirectUpload.js) as a second line of defense: even a blob
  // this can't reach (a crash before `finally` runs at all) no longer blocks
  // the next retry.
  try {
    // useCache:false (found 2026-09-09, @vercel/blob installed at ^2.3.3 —
    // Vercel's build resolves whatever the caret allows, currently up to
    // 2.8.0, and the two SDKs behave differently here). This function only
    // ever reads a blob it wrote itself, seconds earlier: the pathname is
    // deterministic and freshly PUT, so the CDN has either no cached entry
    // yet or — worse — a stale/negative one from a PRIOR attempt at the same
    // deterministic pathname (an earlier failed upload retry, same
    // `<productId>/<filename>`). With caching left on default (true), that
    // stale entry wins: `get()` returns a stream that decodes to garbage or
    // empty bytes, no error thrown, and a corrupt hero silently reaches
    // GitHub — that is what broke Ursaring's hero just now. useCache:false
    // forces this read to hit origin storage, guaranteeing it sees the bytes
    // this same request chain just wrote, at the cost of a slightly slower
    // read — a cost this staging path (never re-read, always freshly
    // written) can always afford.
    const result = await blobGet(blobUrl, { access: 'private', token: blobToken, useCache: false })
    // Also newly documented behavior of the same SDK bump: get() returns
    // `null` for "not found" instead of throwing — that surfaced as
    // "Cannot read properties of null (reading 'statusCode')" on Altaria's
    // upload just now, a crash with no information in it. A blob that
    // legitimately isn't there yet (upload still propagating) is exactly the
    // case useCache:false above should eliminate; if it still happens, this
    // at least fails with a message that says what happened instead of a
    // bare null-property TypeError.
    if (!result) {
      throw new Error(`Blob non trovato dopo l'upload di ${label} — riprova`)
    }
    if (result.statusCode !== 200) {
      throw new Error(`Failed to download ${label}: blob returned ${result.statusCode}`)
    }
    const chunks = []
    for await (const chunk of result.stream) chunks.push(Buffer.from(chunk))
    return Buffer.concat(chunks).toString('base64')
  } finally {
    blobDel(blobUrl, { token: blobToken }).catch(() => {})
  }
}

export default async function handler(req, res) {
  const allowed = applyCors(req, res)
  if (req.method === 'OPTIONS') return res.status(allowed ? 200 : 403).end()
  if (!allowed) return res.status(403).json({ error: 'Forbidden' })

  // ── Cron GET: process due queue items ───────────────────────────────────────
  if (req.method === 'GET') {
    const cronSecret = process.env.CRON_SECRET
    const authHeader = req.headers['authorization'] || ''
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return res.status(401).json({ error: 'Unauthorized' })
    }
    const githubToken = process.env.GITHUB_TOKEN
    if (!githubToken) return res.status(500).json({ error: 'GITHUB_TOKEN not configured' })

    const now = new Date()

    // Ogni blocco di questo cron è indipendente e va in try/catch proprio: un
    // errore nella coda social non deve impedire le email dei carrelli, né la
    // promozione del drop programmato. È esattamente il bug che ha tenuto
    // ferme le email di recupero carrello per otto giorni — non un errore, ma
    // un `return` anticipato quando la coda era vuota, che rendeva
    // irraggiungibile tutto ciò che veniva dopo. Da qui in poi: nessun return
    // prima della risposta finale.
    let processed = 0
    let queueDue  = 0
    try {
      const { items, sha } = await readQueue(githubToken)
      const due = items.filter(it => it.status === 'pending' && new Date(it.scheduledAt) <= now)
      queueDue = due.length

      for (const item of due) {
        try {
          const result = await fetch(
            `${process.env.VERCEL_URL ? 'https://' + process.env.VERCEL_URL : 'http://localhost:3000'}/api/publish-social`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                password: ADMIN_PASSWORD,
                platform: item.platform,
                imageUrl: item.imageUrl,
                videoUrl: item.videoUrl,
                caption:  item.caption,
                hashtags: item.hashtags,
                altText:  item.altText,
                title:    item.title,
                description: item.description,
                link:     item.link,
              }),
            }
          ).then(r => r.json())

          item.status      = result.ok ? 'published' : 'failed'
          item.publishedAt = result.ok ? new Date().toISOString() : null
          item.error       = result.ok ? null : (result.error || 'Unknown error')
          if (result.ok) processed++
        } catch (e) {
          item.status = 'failed'
          item.error  = e.message
        }
      }

      if (due.length) await writeQueue(items, sha, `[cron] Process ${processed} queue items`, githubToken)
    } catch (e) {
      console.error('[cron] queue error:', e.message)
    }

    // ── Abandoned cart emails ───────────────────────────────────────────────
    let cartsSent = 0
    try {
      const CARTS_PATH  = 'src/data/abandoned-carts.json'
      const CART_WINDOW = 30 * 60 * 1000 // 30 minutes minimum age before sending
      let cartFile, cartSha, carts = []
      try {
        cartFile = await ghGet(CARTS_PATH, githubToken)
        cartSha  = cartFile.sha
        carts    = JSON.parse(Buffer.from(cartFile.content, 'base64').toString('utf-8'))
      } catch { /* file may not exist yet */ }

      const eligible = carts.filter(c =>
        !c.sent &&
        !c.converted &&
        (now - new Date(c.capturedAt)) > CART_WINDOW
      )

      for (const cart of eligible) {
        const { subject, html, from } = buildAbandonedCartEmail({
          email:     cart.email,
          cartItems: cart.cartItems || [],
          site:      cart.site,
        })
        const result = await sendEmail({ to: cart.email, subject, html, from })
        cart.sent   = true
        cart.sentAt = new Date().toISOString()
        if (!result.ok) cart.sendError = result.error
        else cartsSent++
      }

      if (eligible.length > 0) {
        const putUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodeURIComponent(CARTS_PATH)}`
        await fetch(putUrl, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${githubToken}`,
            Accept: 'application/vnd.github+json',
            'Content-Type': 'application/json',
            'X-GitHub-Api-Version': '2022-11-28',
          },
          body: JSON.stringify({
            message: `[cron] Abandoned cart emails sent: ${cartsSent}`,
            content: Buffer.from(JSON.stringify(carts, null, 2) + '\n').toString('base64'),
            branch:  GITHUB_BRANCH,
            ...(cartSha ? { sha: cartSha } : {}),
          }),
        })
      }
    } catch (e) {
      console.error('[cron] abandoned cart error:', e.message)
    }

    // ── Promozione del drop programmato ─────────────────────────────────────
    // Il vincolo che decide questa architettura sta in cima a
    // api/_lib/drop-schedule.js: il bundle del client è deciso al momento
    // della build, quindi la rotazione dei drop deve passare da un COMMIT
    // (che fa partire il deploy) e non da un controllo a runtime. Il cron
    // scrive src/data/drop.js e il deploy fa il resto.
    let promoted = null
    let promotionReason = null
    try {
      const dropFile = await ghGet(DROP_CONFIG_PATH, githubToken)
      const dropRaw  = Buffer.from(dropFile.content, 'base64').toString('utf-8')
      const dropCfg  = parseDropConfig(dropRaw)

      let { entry, index, reason } = pickDueDrop(dropCfg, now)
      let baseCfg = dropCfg
      // Nessun drop messo a mano da far partire e il corrente e' chiuso: tocca
      // alla rotazione (systemDrop). Passa dalla stessa promozione degli altri.
      if (!entry) {
        const auto = systemDrop(dropCfg, now, { exists: (id) => catalogo.some((p) => p.id === id) })
        if (auto) {
          baseCfg = { ...dropCfg, scheduled: [...(dropCfg.scheduled || []), auto] }
          entry = auto
          index = baseCfg.scheduled.length - 1
          reason = `rotazione: ${auto.title}`
        }
      }
      promotionReason = reason

      if (entry) {
        const nextCfg = promoteDrop(baseCfg, index, now)

        // Ultimo cancello prima di scrivere. save-drop valida già ogni voce
        // programmata al salvataggio, ma questo commit lo fa una macchina di
        // notte: una config invalida qui farebbe fallire OGNI deploy
        // successivo su un file che nessun umano ha toccato, e il pannello
        // admin non ha modo di ripararlo (get-drop riparsa lo stesso file).
        // Meglio non promuovere e lasciarlo scritto nel log.
        const validation = validateDropConfig(nextCfg)
        if (!validation.ok) {
          promotionReason = `promozione ANNULLATA — config risultante invalida: ${validation.error}`
          console.error('[cron] drop promotion aborted:', validation.error)
        } else {
          // Nessun [skip ci] qui, al contrario dei commit di vendite e
          // carrelli: il deploy È il meccanismo: senza rebuild il nuovo
          // `current` punterebbe a prodotti che il bundle non contiene.
          await ghPut(
            DROP_CONFIG_PATH,
            serializeDropConfig(nextCfg),
            dropFile.sha,
            `[drop] promote ${entry.id} (drop ${entry.number})`,
            githubToken,
          )
          promoted = { id: entry.id, number: entry.number, startsAt: entry.startsAt }
          console.log('[cron] drop promoted:', entry.id)
        }
      }
    } catch (e) {
      console.error('[cron] drop promotion error:', e.message)
      promotionReason = `errore: ${e.message}`
    }

    return res.status(200).json({ processed, total: queueDue, cartsSent, promoted, promotionReason })
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  // ── Vercel Blob client-upload token exchange (bypasses 4.5 MB body limit) ──
  // The @vercel/blob/client `upload()` calls this endpoint twice:
  // 1. blob.generate-client-token  → we return a one-time upload token
  // 2. blob.upload-completed        → we acknowledge (client then calls upload-image)
  const rawBody = req.body || {}
  if (rawBody.type === 'blob.generate-client-token' || rawBody.type === 'blob.upload-completed') {
    const blobToken = process.env.BLOB_READ_WRITE_TOKEN
    if (!blobToken) return res.status(500).json({ error: 'BLOB_READ_WRITE_TOKEN not configured' })
    try {
      // Adapt Express req headers to the Headers-like interface handleUpload expects
      const headerMap = {}
      for (const [k, v] of Object.entries(req.headers)) {
        headerMap[k] = Array.isArray(v) ? v[0] : v
      }
      // Reconstruct a request-like object that handleUpload understands.
      // We deliberately omit onUploadCompleted — the client registers the asset
      // itself by calling upload-image after the blob upload completes.
      const host   = headerMap['host'] || 'jayl.store'
      const proto  = headerMap['x-forwarded-proto'] || 'https'
      const fakeUrl = `${proto}://${host}/api/admin`
      const jsonResponse = await handleUpload({
        body:    rawBody,
        request: {
          url:     fakeUrl,
          headers: { get: (n) => headerMap[n.toLowerCase()] ?? null },
        },
        token:   blobToken,
        // Questo ramo gira PRIMA del controllo password qui sotto: senza
        // questa verifica chiunque otteneva un token di upload con
        // allowOverwrite, cioe' poteva sostituire i file di stampa in
        // designs/ che finiscono da Gelato. Tutti i chiamanti
        // (blobDirectUpload) mandano gia' la password in clientPayload.
        onBeforeGenerateToken: async (_pathname, clientPayload) => {
          let pw = null
          try { pw = JSON.parse(clientPayload || '{}').password } catch { /* payload non JSON */ }
          if (!ADMIN_PASSWORD || pw !== ADMIN_PASSWORD) throw new Error('Unauthorized')
          return {
            allowedContentTypes: [
              'image/jpeg', 'image/jpg', 'image/png', 'image/webp',
              'image/gif', 'image/avif',
              'video/mp4', 'video/quicktime', 'video/webm',
            ],
            maximumSizeInBytes: 500 * 1024 * 1024, // 500 MB
            // Baked into the signed clientToken now, not sent as a client
            // header (see blobDirectUpload.js — `x-allow-overwrite` used to
            // live there and the browser's CORS preflight now rejects it,
            // since blob.vercel-storage.com stopped listing it in
            // Access-Control-Allow-Headers). Every caller here uses a
            // deterministic pathname on purpose (see blobDirectUpload.js
            // header comment on allowOverwrite) — a re-upload of the same
            // file for the same product replaces what's there.
            allowOverwrite: true,
          }
        },
        // No onUploadCompleted — skips the server callback entirely
      })
      return res.status(200).json(jsonResponse)
    } catch (e) {
      return res.status(e.message === 'Unauthorized' ? 401 : 400).json({ error: e.message })
    }
  }

  const { action, password, ...data } = req.body || {}

  if (!ADMIN_PASSWORD || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  if (action === 'verify-password') {
    return res.status(200).json({ ok: true })
  }

  const githubToken = process.env.GITHUB_TOKEN
  if (!githubToken) {
    return res.status(500).json({ error: 'GITHUB_TOKEN not configured on server' })
  }

  try {
    // ── save-product ──────────────────────────────────────────────────────────
    if (action === 'save-product') {
      const { product } = data
      if (!product?.id) return res.status(400).json({ error: 'product.id required' })

      // Download any expiring Gelato S3 mockups → committed local paths (no blank galleries)
      if (Array.isArray(product.images)) {
        const original = product.images
        product.images = await localizeGelatoMockups(product.id, product.title, original, githubToken)
        const remap = new Map(original.map((o, i) => [o, product.images[i]]))
        if (product.image)     product.image     = remap.get(product.image)     ?? product.image
        if (product.heroImage) product.heroImage = remap.get(product.heroImage) ?? product.heroImage
      }

      const { products, sha, previousCount } = await readAdminProducts(githubToken)
      const idx = products.findIndex(p => p.id === product.id)
      // Preserve createdAt on update; stamp it on first save
      const existing = idx >= 0 ? products[idx] : null
      const productWithMeta = {
        ...product,
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      if (idx >= 0) products[idx] = productWithMeta
      else products.push(productWithMeta)

      await writeAdminProducts(products, sha, `admin: ${idx >= 0 ? 'update' : 'add'} ${product.id}`, githubToken, previousCount)
      return res.status(200).json({ ok: true })
    }

    // ── set-featured ──────────────────────────────────────────────────────────
    // Sets featured slot for a product: featured = 1 | 2 | false
    // Slot 1 → section 3 (first visible on homepage)
    // Slot 2 → section 4 (second fullscreen)
    // Assigning a slot removes that slot from any other product first.
    if (action === 'set-featured') {
      const { productId, featured } = data   // featured = 1 | 2 | false
      if (!productId) return res.status(400).json({ error: 'productId required' })

      const { products, sha, previousCount } = await readAdminProducts(githubToken)
      const idx = products.findIndex(p => p.id === productId)
      if (idx < 0) return res.status(404).json({ error: 'Product not found' })

      // Clear this slot from whoever currently holds it
      if (featured === 1 || featured === 2) {
        for (let i = 0; i < products.length; i++) {
          if (i !== idx && products[i].featured === featured) {
            products[i] = { ...products[i], featured: false }
          }
        }
      }

      const slot = featured === 1 ? 1 : featured === 2 ? 2 : false
      products[idx] = { ...products[idx], featured: slot, updatedAt: new Date().toISOString() }
      await writeAdminProducts(products, sha,
        `admin: ${slot ? `set slot ${slot}` : 'unfeature'} ${productId}`, githubToken, previousCount)
      return res.status(200).json({ ok: true })
    }

    // ── update-product-images ─────────────────────────────────────────────────
    // Lightweight action: updates only the images/image fields of an existing product.
    // Used by the Review panel "Pubblica su jayl.store" without requiring the full product object.
    if (action === 'update-product-images') {
      const { productId, images: newImages, heroImage, image: explicitImage, detailImage, heroShots, videoUrl, imageSides } = data
      if (!productId || !Array.isArray(newImages)) {
        return res.status(400).json({ error: 'productId and images[] required' })
      }
      const { products, sha, previousCount } = await readAdminProducts(githubToken)
      const idx = products.findIndex(p => p.id === productId)
      if (idx < 0) return res.status(404).json({ error: 'Product not found' })
      // Download any expiring Gelato S3 mockups → committed local paths (no blank galleries)
      const localImages = await localizeGelatoMockups(productId, products[idx].title, newImages, githubToken)
      const remap = new Map(newImages.map((o, i) => [o, localImages[i]]))
      const fixUrl = (u) => (u == null ? u : remap.get(u) ?? u)
      products[idx] = {
        ...products[idx],
        images:    localImages,
        // explicitImage = 16:9 desktop hero set by admin; heroImage = 9:16 mobile hero
        image:     fixUrl(explicitImage ?? heroImage ?? localImages[0] ?? products[idx].image),
        heroImage: fixUrl(heroImage     ?? localImages[0] ?? products[idx].heroImage),
        // detailImage = shown via "hold to reveal" on product page
        ...(detailImage !== undefined ? { detailImage: detailImage || null } : {}),
        // Ruoli hero (src/lib/productMedia.js): foto hero e video hero. Un
        // videoUrl vuoto toglie il video (undefined sparisce dal JSON).
        ...(Array.isArray(heroShots) ? { heroShots: heroShots.filter(Boolean).map(fixUrl) } : {}),
        ...(videoUrl !== undefined ? { videoUrl: (typeof videoUrl === 'string' && videoUrl.trim()) || undefined } : {}),
        // Lato di ogni foto in scheda: 'front' | 'back' (senza voce = lato principale).
        ...(imageSides && typeof imageSides === 'object' ? {
          imageSides: Object.fromEntries(Object.entries(imageSides)
            .filter(([u, v]) => u && (v === 'front' || v === 'back'))
            .map(([u, v]) => [fixUrl(u), v])),
        } : {}),
        updatedAt: new Date().toISOString(),
      }
      await writeAdminProducts(products, sha, `admin: update images order for ${productId}`, githubToken, previousCount)
      return res.status(200).json({ ok: true })
    }

    // ── delete-product ────────────────────────────────────────────────────────
    if (action === 'delete-product') {
      const { productId } = data
      if (!productId) return res.status(400).json({ error: 'productId required' })

      const { products, sha, previousCount } = await readAdminProducts(githubToken)
      const filtered = products.filter(p => p.id !== productId)
      if (filtered.length === products.length) {
        return res.status(404).json({ error: 'Product not found in admin products' })
      }
      await writeAdminProducts(filtered, sha, `admin: delete ${productId}`, githubToken, previousCount)
      return res.status(200).json({ ok: true })
    }

    // ── upload-image ──────────────────────────────────────────────────────────
    // Accepts either a Vercel Blob URL (`blobUrl`) or a legacy base64 `dataUrl`.
    // Images AND videos end up in the repo (public/images/<id>/), downloaded
    // from the blob first when that is how they arrived. Videos are also
    // registered in _videos.json.
    if (action === 'upload-image') {
      const { productId, filename, dataUrl, blobUrl, isVideo } = data
      if (!productId || !filename) {
        return res.status(400).json({ error: 'productId and filename required' })
      }
      if (!dataUrl && !blobUrl) {
        return res.status(400).json({ error: 'blobUrl or dataUrl required' })
      }
      if (!/^[a-zA-Z0-9_\-./]+$/.test(productId) || !/^[a-zA-Z0-9_\-.]+$/.test(filename)) {
        return res.status(400).json({ error: 'Invalid productId or filename' })
      }

      // Videos: always into the repo. They used to stay on Blob when they came
      // in that way, with the blob url saved as the video's url — but the store
      // is PRIVATE (see blobToBase64), so every such url answered 403: black
      // preview in the admin, no hero video on the site (drop 6, 30/9).
      if (isVideo || /\.(mp4|mov|webm)$/i.test(filename)) {
        const base64 = blobUrl
          ? await blobToBase64(blobUrl, 'video')
          : dataUrl.replace(/^data:[^;]+;base64,/, '')
        const filePath = `public/images/${productId}/${filename}`
        let existingSha = null
        try { const ex = await ghGet(filePath, githubToken); existingSha = ex.sha } catch {}
        const ghRes = await fetch(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodeURIComponent(filePath)}`, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${githubToken}`,
            Accept: 'application/vnd.github+json',
            'Content-Type': 'application/json',
            'X-GitHub-Api-Version': '2022-11-28',
          },
          body: JSON.stringify({
            message: `admin: upload video ${filename} for ${productId}`,
            content: base64,
            branch: GITHUB_BRANCH,
            ...(existingSha ? { sha: existingSha } : {}),
          }),
        })
        if (!ghRes.ok) {
          const err = await ghRes.json().catch(() => ({}))
          throw new Error(`Video upload failed: ${ghRes.status} — ${JSON.stringify(err.message || '')}`)
        }
        const rawUrl = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/${filePath}`
        await addToVideosManifest(productId, { url: rawUrl, name: filename, path: filePath, isVideo: true }, githubToken)
        // `path` is what the site serves after the deploy this commit starts:
        // the one to save as a product's videoUrl.
        return res.status(200).json({ ok: true, path: `/${filePath.replace(/^public\//, '')}`, url: rawUrl })
      }

      // Images: get base64 content (from blob download or from data URL)
      let base64
      if (blobUrl) {
        base64 = await blobToBase64(blobUrl, 'uploaded file')
      } else {
        // Legacy path: base64 data URL (still works for small files)
        base64 = dataUrl.replace(/^data:[^;]+;base64,/, '')
      }

      const filePath = `public/images/${productId}/${filename}`
      const ghUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodeURIComponent(filePath)}`
      // Più immagini caricate insieme = più commit su main nello stesso
      // istante: GitHub risponde 409 ("is at X but expected Y") a chi arriva
      // secondo. Si rilegge lo sha e si riprova, con un'attesa crescente.
      let ghRes
      for (let tentativo = 0; tentativo < 5; tentativo++) {
        let existingSha = null
        try {
          const existing = await ghGet(filePath, githubToken)
          existingSha = existing.sha
        } catch {}
        ghRes = await fetch(ghUrl, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${githubToken}`,
            Accept: 'application/vnd.github+json',
            'Content-Type': 'application/json',
            'X-GitHub-Api-Version': '2022-11-28',
          },
          body: JSON.stringify({
            message: `admin: upload image ${filename} for ${productId}`,
            content: base64,
            branch: GITHUB_BRANCH,
            ...(existingSha ? { sha: existingSha } : {}),
          }),
        })
        if (ghRes.status !== 409 && ghRes.status !== 422) break
        await new Promise(r => setTimeout(r, 400 * (tentativo + 1) + Math.random() * 400))
      }
      if (!ghRes.ok) {
        const err = await ghRes.json().catch(() => ({}))
        throw new Error(`Image upload failed: ${ghRes.status} — ${JSON.stringify(err.message || '')}`)
      }
      // Return a raw GitHub CDN URL so the thumbnail shows immediately
      const rawUrl = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/${filePath}`
      // filePath is "public/images/<id>/<file>" — strip the "public/" prefix
      // entirely, don't replace "public" with "images" (that doubled the
      // segment into "/images/images/..." and broke every hero the Drop tab
      // set: bug introduced in cf15b02, never exercised until a real upload).
      return res.status(200).json({ ok: true, path: `/${filePath.replace(/^public\//, '')}`, url: rawUrl })
    }

    // ── list-images ───────────────────────────────────────────────────────────
    if (action === 'list-images') {
      const { productId } = data
      if (!productId) return res.status(400).json({ error: 'productId required' })

      try {
        const files = await ghGet(`public/images/${productId}`, githubToken)
        const images = Array.isArray(files)
          ? files
              // include images AND GitHub-stored videos; skip internal manifest files
              .filter(f => /\.(jpe?g|png|webp|gif|avif|mp4|mov)$/i.test(f.name))
              .map(f => ({
                name:    f.name,
                path:    f.path,
                sha:     f.sha,
                // Use raw.githubusercontent.com so thumbnails show immediately
                // (no need to wait for a Vercel redeploy)
                url: `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/public/images/${productId}/${f.name}`,
                isVideo: /\.(mp4|mov)$/i.test(f.name),
              }))
          : []

        // Merge in blob-stored videos from the per-product manifest
        const { entries: blobAssets } = await readVideosManifest(productId, githubToken)

        return res.status(200).json({ images: [...images, ...blobAssets] })
      } catch {
        return res.status(200).json({ images: [] })
      }
    }

    // ── import-gelato-images ──────────────────────────────────────────────────
    // Downloads images from Gelato CDN and commits them with SEO filenames.
    // Payload: { productId, productTitle, images: [{ src, color }] }
    if (action === 'import-gelato-images') {
      const { productId, productTitle, images: imageList } = data
      if (!productId || !Array.isArray(imageList) || imageList.length === 0) {
        return res.status(400).json({ error: 'productId and images[] required' })
      }
      if (!/^[a-zA-Z0-9_-]+$/.test(productId)) {
        return res.status(400).json({ error: 'Invalid productId' })
      }

      // Build a base slug from the product title for SEO filenames
      const titleSlug = (productTitle || productId)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 45)

      // Per-color counter so we get: product-name-black-01.jpg, product-name-black-02.jpg…
      const colorCounters = {}
      const paths = []

      const gelatoApiKey = (process.env.GELATO_API_KEY || '').replace(/[^\x20-\x7E]/g, '').trim()

      for (let i = 0; i < imageList.length; i++) {
        const { src: srcUrl, color } = imageList[i]
        if (!srcUrl) continue
        try {
          // Only add Gelato API key for actual Gelato API endpoints (not S3 presigned URLs)
          const isGelatoApi = /gelatoapis\.com/i.test(srcUrl)
          const imgRes = await fetch(srcUrl, isGelatoApi && gelatoApiKey
            ? { headers: { 'X-API-KEY': gelatoApiKey } }
            : {})
          if (!imgRes.ok) {
            console.warn(`[admin] skip image ${i + 1} — HTTP ${imgRes.status}`)
            continue
          }
          const arrayBuffer = await imgRes.arrayBuffer()
          const base64      = Buffer.from(arrayBuffer).toString('base64')
          const ct  = imgRes.headers.get('content-type') || 'image/jpeg'
          const ext = ct.split('/')[1]?.split(';')[0]?.replace('jpeg', 'jpg') || 'jpg'

          // SEO filename: {product-title}-{color}-01.jpg (or -mockup-01 if no color)
          const colorSlug = color
            ? color.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
            : 'mockup'
          colorCounters[colorSlug] = (colorCounters[colorSlug] || 0) + 1
          const n        = String(colorCounters[colorSlug]).padStart(2, '0')
          const filename = `${titleSlug}-${colorSlug}-${n}.${ext}`
          const filePath = `public/images/${productId}/${filename}`

          let existingSha = null
          try { const ex = await ghGet(filePath, githubToken); existingSha = ex.sha } catch {}

          const ghUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodeURIComponent(filePath)}`
          const ghRes = await fetch(ghUrl, {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${githubToken}`,
              Accept: 'application/vnd.github+json',
              'Content-Type': 'application/json',
              'X-GitHub-Api-Version': '2022-11-28',
            },
            body: JSON.stringify({
              message: `admin: import gelato mockup ${filename} for ${productId}`,
              content: base64,
              branch: GITHUB_BRANCH,
              ...(existingSha ? { sha: existingSha } : {}),
            }),
          })
          if (!ghRes.ok) {
            const err = await ghRes.json().catch(() => ({}))
            console.warn(`[admin] upload failed ${filename}: ${ghRes.status} ${JSON.stringify(err.message || '')}`)
            continue
          }
          paths.push(`/images/${productId}/${filename}`)
        } catch (e) {
          console.warn(`[admin] error importing image ${i + 1}: ${e.message}`)
        }
      }
      return res.status(200).json({ ok: true, paths })
    }

    // ── upload-design ─────────────────────────────────────────────────────────
    // Stores print-ready design files under public/designs/{productId}/
    // No compression — preserves full quality for printing.
    if (action === 'upload-design') {
      const { productId, filename, blobUrl, dataUrl } = data
      if (!productId || !filename) {
        return res.status(400).json({ error: 'productId and filename required' })
      }
      if (!blobUrl && !dataUrl) {
        return res.status(400).json({ error: 'blobUrl or dataUrl required' })
      }
      if (!/^[a-zA-Z0-9_\-./]+$/.test(productId) || !/^[a-zA-Z0-9_\-.]+$/.test(filename)) {
        return res.status(400).json({ error: 'Invalid productId or filename' })
      }

      let base64
      if (blobUrl) {
        base64 = await blobToBase64(blobUrl, 'design file')
      } else {
        base64 = dataUrl.replace(/^data:[^;]+;base64,/, '')
      }

      const filePath = `public/designs/${productId}/${filename}`
      let existingSha = null
      try { const ex = await ghGet(filePath, githubToken); existingSha = ex.sha } catch {}

      const ghUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodeURIComponent(filePath)}`
      const ghRes = await fetch(ghUrl, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${githubToken}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({
          message: `admin: upload design ${filename} for ${productId} [skip ci]`,
          content: base64,
          branch: GITHUB_BRANCH,
          ...(existingSha ? { sha: existingSha } : {}),
        }),
      })
      if (!ghRes.ok) {
        const err = await ghRes.json().catch(() => ({}))
        throw new Error(`Design upload failed: ${ghRes.status} — ${JSON.stringify(err.message || '')}`)
      }
      const rawUrl = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/${filePath}`

      // Confirm the raw CDN (Fastly, in front of raw.githubusercontent.com) is
      // actually serving the byte-exact file before telling the operator the
      // upload succeeded. That CDN caches per-path and does not invalidate the
      // instant a commit lands via the Contents API — a real order (Altaria,
      // 2026-08-31) reached Gelato with "issue with the design file" seconds
      // after the design was uploaded; the same URL, fetched minutes later,
      // served the correct bytes with an `x-cache: MISS` first-hit. Gelato
      // fetches printFileUrl at order time, not at upload time, so a stale or
      // 404 response from a not-yet-propagated edge silently poisons every
      // order placed in that window — the upload itself looks successful.
      const expectedBytes = Buffer.from(base64, 'base64').length
      let propagated = false
      for (let attempt = 0; attempt < 6 && !propagated; attempt++) {
        if (attempt > 0) await new Promise((r) => setTimeout(r, 1500))
        try {
          const check = await fetch(rawUrl, { cache: 'no-store' })
          const len = Number(check.headers.get('content-length') || 0)
          if (check.ok && len === expectedBytes) propagated = true
        } catch { /* transient — retry */ }
      }

      return res.status(200).json({
        ok: true,
        url: rawUrl,
        ...(propagated ? {} : {
          warning: 'Il file è committato ma la CDN GitHub non lo serve ancora byte-per-byte dopo ~9s. ' +
                    'Attendi circa 30-60s prima di inviare un ordine reale a Gelato — altrimenti Gelato ' +
                    'può scaricare una versione non ancora propagata e segnalare "issue with the design file".',
        }),
      })
    }

    // ── delete-image ──────────────────────────────────────────────────────────
    if (action === 'delete-image') {
      const { path: filePath, sha } = data
      if (!filePath || !sha) return res.status(400).json({ error: 'path and sha required' })
      await ghDelete(filePath, sha, `admin: delete image ${filePath}`, githubToken)
      return res.status(200).json({ ok: true })
    }

    // ── read-product ─────────────────────────────────────────────────────────
    if (action === 'read-product') {
      const { productId } = data
      if (!productId) return res.status(400).json({ error: 'productId required' })
      const { products } = await readAdminProducts(githubToken)
      const product = products.find(p => p.id === productId)
      if (!product) return res.status(404).json({ error: 'Product not found in admin products' })
      return res.status(200).json({ product })
    }

    // ── list-collections ──────────────────────────────────────────────────────
    if (action === 'list-collections') {
      const { collections } = await readAdminCollections(githubToken)
      return res.status(200).json({ collections })
    }

    // ── save-collection ───────────────────────────────────────────────────────
    if (action === 'save-collection') {
      const { collection } = data
      if (!collection?.id) return res.status(400).json({ error: 'collection.id required' })

      const { collections, sha } = await readAdminCollections(githubToken)
      const idx = collections.findIndex(c => c.id === collection.id)
      if (idx >= 0) collections[idx] = collection
      else collections.push(collection)

      await writeAdminCollections(collections, sha, `admin: ${idx >= 0 ? 'update' : 'add'} collection ${collection.id}`, githubToken)
      return res.status(200).json({ ok: true })
    }

    // ── delete-collection ─────────────────────────────────────────────────────
    if (action === 'delete-collection') {
      const { collectionId } = data
      if (!collectionId) return res.status(400).json({ error: 'collectionId required' })

      const { collections, sha } = await readAdminCollections(githubToken)
      const filtered = collections.filter(c => c.id !== collectionId)
      if (filtered.length === collections.length) {
        return res.status(404).json({ error: 'Collection not found' })
      }
      await writeAdminCollections(filtered, sha, `admin: delete collection ${collectionId}`, githubToken)
      return res.status(200).json({ ok: true })
    }

    // ── reorder-collections ───────────────────────────────────────────────────
    if (action === 'reorder-collections') {
      const { collections } = data
      if (!Array.isArray(collections)) return res.status(400).json({ error: 'collections array required' })

      const { sha } = await readAdminCollections(githubToken)
      await writeAdminCollections(collections, sha, 'admin: reorder collections', githubToken)
      return res.status(200).json({ ok: true })
    }

    // ── read-prompts ──────────────────────────────────────────────────────────
    if (action === 'read-prompts') {
      try {
        const file    = await ghGet(GENERATE_PROMPTS_PATH, githubToken)
        const content = Buffer.from(file.content, 'base64').toString('utf8')
        const match   = content.match(/export const generatePrompts = (\{[\s\S]*\})/)
        if (!match) return res.status(200).json({ prompts: null, sha: file.sha })
        return res.status(200).json({ prompts: JSON.parse(match[1]), sha: file.sha })
      } catch {
        return res.status(200).json({ prompts: null, sha: null })
      }
    }

    // ── save-prompts ──────────────────────────────────────────────────────────
    if (action === 'save-prompts') {
      const { prompts } = data
      if (!prompts) return res.status(400).json({ error: 'prompts required' })
      const content = `// This file is managed by the JAYL admin panel. Do not edit manually.\nexport const generatePrompts = ${JSON.stringify(prompts, null, 2)}\n`
      let sha = null
      try { const f = await ghGet(GENERATE_PROMPTS_PATH, githubToken); sha = f.sha } catch {}
      await ghPut(GENERATE_PROMPTS_PATH, content, sha, 'admin: update generate prompts', githubToken)
      return res.status(200).json({ ok: true })
    }

    // ── import-generated-asset ────────────────────────────────────────────────
    // Downloads a generated image/video URL and commits it to GitHub.
    // Payload: { productId, assetUrl, assetType: 'image'|'video' }
    if (action === 'import-generated-asset') {
      const { productId, assetUrl, assetType = 'image' } = data
      if (!productId || !assetUrl) {
        return res.status(400).json({ error: 'productId and assetUrl required' })
      }
      if (!/^[a-zA-Z0-9_-]+$/.test(productId)) {
        return res.status(400).json({ error: 'Invalid productId' })
      }

      const assetRes = await fetch(assetUrl)
      if (!assetRes.ok) {
        return res.status(502).json({ error: `Could not download asset: HTTP ${assetRes.status}` })
      }

      const arrayBuffer = await assetRes.arrayBuffer()
      const base64      = Buffer.from(arrayBuffer).toString('base64')
      const ct  = assetRes.headers.get('content-type') || (assetType === 'video' ? 'video/mp4' : 'image/jpeg')
      const ext = ct.split('/')[1]?.split(';')[0]?.replace('jpeg', 'jpg') || (assetType === 'video' ? 'mp4' : 'jpg')

      const timestamp = Date.now()
      const filename  = `generated-${assetType === 'video' ? 'video' : 'img'}-${timestamp}.${ext}`
      const filePath  = `public/images/${productId}/generated/${filename}`

      let existingSha = null
      try { const ex = await ghGet(filePath, githubToken); existingSha = ex.sha } catch {}

      const ghUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodeURIComponent(filePath)}`
      const ghRes = await fetch(ghUrl, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${githubToken}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({
          message: `admin: save generated ${assetType} for ${productId}`,
          content: base64,
          branch: GITHUB_BRANCH,
          ...(existingSha ? { sha: existingSha } : {}),
        }),
      })

      if (!ghRes.ok) {
        const err = await ghRes.json().catch(() => ({}))
        throw new Error(`GitHub upload failed: ${ghRes.status} — ${JSON.stringify(err.message || '')}`)
      }

      const publicPath = `/images/${productId}/generated/${filename}`
      return res.status(200).json({ ok: true, path: publicPath })
    }

    // ── save-social-links ─────────────────────────────────────────────────────
    if (action === 'save-social-links') {
      const { links } = data
      if (!links || typeof links !== 'object') return res.status(400).json({ error: 'links object required' })

      // La whitelist non è più scritta qui: è SOCIAL_CHANNELS in
      // api/_lib/social-links.js, la stessa lista che genera i campi del
      // pannello e le icone della navbar. Quando erano tre copie separate
      // divergevano — `facebook` aveva una chiave nel file di dati ma nessun
      // campo, nessuna icona e nessun posto in questa whitelist: un canale
      // che il pannello non poteva riempire e che il server avrebbe scartato
      // comunque, in silenzio.
      //
      // sanitizeSocialLinks normalizza anche gli handle scritti senza
      // protocollo e rifiuta ogni schema che non sia http/https: questi
      // valori finiscono in un href renderizzato a ogni visitatore.
      const safe = sanitizeSocialLinks(links)

      // Un valore rifiutato dalla normalizzazione (schema non http, URL
      // malformato) tornerebbe stringa vuota, cioè "canale scollegato": senza
      // dirlo, l'admin salverebbe, vedrebbe "✓ salvato" e poi nessuna icona,
      // senza capire perché.
      const rejected = Object.keys(safe).filter((k) => links[k] && String(links[k]).trim() && !safe[k])
      if (rejected.length) {
        return res.status(400).json({ error: `link non valido per: ${rejected.join(', ')} — serve un URL http(s) o un handle` })
      }

      let sha = null
      try { const f = await ghGet(SOCIAL_LINKS_PATH, githubToken); sha = f.sha } catch {}
      await ghPut(SOCIAL_LINKS_PATH, serializeSocialLinks(safe), sha, 'admin: update social links', githubToken)
      return res.status(200).json({ ok: true, links: safe })
    }

    // ── personas: list ───────────────────────────────────────────────────────
    if (action === 'list-personas') {
      const { personas } = await readPersonas(githubToken)
      return res.status(200).json({ personas })
    }

    // ── personas: save (create or update) ────────────────────────────────────
    if (action === 'save-persona') {
      const { persona } = data
      if (!persona?.id || !persona?.name) return res.status(400).json({ error: 'persona.id and persona.name required' })
      const { personas, sha } = await readPersonas(githubToken)
      const idx = personas.findIndex(p => p.id === persona.id)
      const safe = {
        id:             String(persona.id),
        name:           String(persona.name || ''),
        handle:         String(persona.handle || ''),
        bio:            String(persona.bio || ''),
        personality:    String(persona.personality || ''),
        aesthetic:      String(persona.aesthetic || ''),
        contentStyle:   String(persona.contentStyle || ''),
        targetAudience: String(persona.targetAudience || ''),
        promptContext:  String(persona.promptContext || ''),
        instagram:      String(persona.instagram || ''),
        tiktok:         String(persona.tiktok || ''),
        youtube:        String(persona.youtube || ''),
        referenceImages: Array.isArray(persona.referenceImages) ? persona.referenceImages : [],
        prompts: (persona.prompts && typeof persona.prompts === 'object') ? persona.prompts : (personas[idx]?.prompts || { mockup: [], video: [] }),
        createdAt:      persona.createdAt || new Date().toISOString(),
        updatedAt:      new Date().toISOString(),
      }
      if (idx >= 0) personas[idx] = safe
      else personas.push(safe)
      await writePersonas(personas, sha, `admin: ${idx >= 0 ? 'update' : 'create'} persona ${safe.id}`, githubToken)
      return res.status(200).json({ ok: true, persona: safe })
    }

    // ── personas: delete ─────────────────────────────────────────────────────
    if (action === 'delete-persona') {
      const { personaId } = data
      if (!personaId) return res.status(400).json({ error: 'personaId required' })
      const { personas, sha } = await readPersonas(githubToken)
      const filtered = personas.filter(p => p.id !== personaId)
      await writePersonas(filtered, sha, `admin: delete persona ${personaId}`, githubToken)
      return res.status(200).json({ ok: true })
    }

    // ── personas: save prompts ────────────────────────────────────────────────
    if (action === 'save-persona-prompts') {
      const { personaId, prompts } = data
      if (!personaId) return res.status(400).json({ error: 'personaId required' })
      if (!prompts || typeof prompts !== 'object') return res.status(400).json({ error: 'prompts object required' })
      const { personas, sha } = await readPersonas(githubToken)
      const idx = personas.findIndex(p => p.id === personaId)
      if (idx === -1) return res.status(404).json({ error: 'Persona not found' })
      personas[idx] = { ...personas[idx], prompts, updatedAt: new Date().toISOString() }
      await writePersonas(personas, sha, `admin: update prompts for persona ${personaId}`, githubToken)
      return res.status(200).json({ ok: true })
    }

    // ── personas: upload reference image ─────────────────────────────────────
    if (action === 'upload-persona-image') {
      const { personaId, filename, dataUrl } = data
      if (!personaId || !filename || !dataUrl) return res.status(400).json({ error: 'personaId, filename, dataUrl required' })
      const base64   = dataUrl.replace(/^data:[^;]+;base64,/, '')
      const filePath = `public/personas/${personaId}/${filename}`
      let existingSha = null
      try { existingSha = (await ghGet(filePath, githubToken)).sha } catch {}
      const putUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodeURIComponent(filePath)}`
      const putRes = await fetch(putUrl, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${githubToken}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'X-GitHub-Api-Version': '2022-11-28' },
        body: JSON.stringify({ message: `admin: upload persona ref image for ${personaId}`, content: base64, branch: GITHUB_BRANCH, ...(existingSha ? { sha: existingSha } : {}) }),
      })
      if (!putRes.ok) {
        const err = await putRes.json().catch(() => ({}))
        throw new Error(`GitHub PUT persona image: ${putRes.status} — ${err.message || ''}`)
      }
      return res.status(200).json({ ok: true, path: `/personas/${personaId}/${filename}` })
    }

    // ── reviews: list-reviews ─────────────────────────────────────────────────
    if (action === 'list-reviews') {
      const REVIEWS_PATH = 'src/data/reviews.json'
      let reviews = []
      try {
        const file = await ghGet(REVIEWS_PATH, githubToken)
        reviews = JSON.parse(Buffer.from(file.content, 'base64').toString('utf-8'))
      } catch {}
      return res.status(200).json({ reviews })
    }

    // ── reviews: moderate (approve / reject / delete) ─────────────────────────
    if (action === 'moderate-review') {
      const { reviewId, decision } = data // decision: 'approve' | 'reject' | 'delete'
      if (!reviewId || !decision) return res.status(400).json({ error: 'reviewId and decision required' })
      const REVIEWS_PATH = 'src/data/reviews.json'
      let reviews = []; let sha = null
      try {
        const file = await ghGet(REVIEWS_PATH, githubToken)
        sha = file.sha
        reviews = JSON.parse(Buffer.from(file.content, 'base64').toString('utf-8'))
      } catch {}

      if (decision === 'delete') {
        reviews = reviews.filter(r => r.id !== reviewId)
      } else {
        const idx = reviews.findIndex(r => r.id === reviewId)
        if (idx === -1) return res.status(404).json({ error: 'Review not found' })
        reviews[idx].status = decision === 'approve' ? 'approved' : 'rejected'
      }

      await ghPut(
        REVIEWS_PATH,
        JSON.stringify(reviews, null, 2) + '\n',
        sha,
        `admin: ${decision} review ${reviewId}`,
        githubToken
      )
      return res.status(200).json({ ok: true })
    }

    // ── emails: list-emails ───────────────────────────────────────────────────
    if (action === 'list-emails') {
      const EMAILS_PATH = 'src/data/emails.json'
      let emails = []
      try {
        const file = await ghGet(EMAILS_PATH, githubToken)
        emails = JSON.parse(Buffer.from(file.content, 'base64').toString('utf-8'))
      } catch {}
      return res.status(200).json({ emails })
    }

    // ── remove-background ─────────────────────────────────────────────────────
    if (action === 'remove-background') {
      const { imageUrl, imageData } = data
      const apiKey = (process.env.FAL_KEY || process.env.FALAI_API_KEY || '').trim()
      if (!apiKey) return res.status(500).json({ error: 'FAL_KEY not configured' })

      const FAL_REST = 'https://rest.alpha.fal.ai'

      let falUrl = imageUrl

      // If a base64 data URL was provided, upload it to fal storage first
      if (!falUrl && imageData) {
        const [header, b64] = imageData.split(',')
        const contentType   = header.match(/:(.*?);/)?.[1] || 'image/jpeg'
        const ext           = contentType.includes('png') ? 'png' : 'jpg'
        const imageBytes    = Buffer.from(b64, 'base64')

        const initRes = await fetch(
          `${FAL_REST}/storage/upload/initiate?storage_type=fal-cdn-v3`,
          {
            method:  'POST',
            headers: { Authorization: `Key ${apiKey}`, 'Content-Type': 'application/json' },
            body:    JSON.stringify({ content_type: contentType, file_name: `rmbg-upload.${ext}` }),
          }
        )
        if (!initRes.ok) {
          const err = await initRes.json().catch(() => ({}))
          return res.status(500).json({ error: `fal storage initiate failed: ${err.message || initRes.status}` })
        }
        const { upload_url, file_url } = await initRes.json()
        const putRes = await fetch(upload_url, {
          method: 'PUT',
          headers: { 'Content-Type': contentType },
          body: imageBytes,
        })
        if (!putRes.ok) return res.status(500).json({ error: `fal storage PUT failed: ${putRes.status}` })
        falUrl = file_url
      }

      if (!falUrl) return res.status(400).json({ error: 'imageUrl or imageData required' })

      const falRes = await fetch('https://fal.run/fal-ai/birefnet', {
        method:  'POST',
        headers: { Authorization: `Key ${apiKey}`, 'Content-Type': 'application/json' },
        body:    JSON.stringify({ image_url: falUrl }),
      })
      const responseBody = await falRes.json().catch(() => null)
      if (!falRes.ok) {
        return res.status(falRes.status).json({
          error: responseBody?.detail || responseBody?.message || `birefnet error ${falRes.status}`,
        })
      }
      const resultUrl = responseBody?.image?.url ?? responseBody?.images?.[0]?.url ?? null
      if (!resultUrl) return res.status(500).json({ error: 'No image URL in birefnet response' })
      return res.status(200).json({ imageUrl: resultUrl })
    }

    // ── publish-social-asset ──────────────────────────────────────────────────
    // Atomic: save assets to product gallery + set hero + update SEO + store social copy
    // Payload: { productId, platform, assets: [{id, imageUrl, videoUrl}], copy: {...} }
    if (action === 'publish-social-asset') {
      const { productId, platform, assets = [], copy = {} } = data
      if (!productId) return res.status(400).json({ error: 'productId required' })
      if (!Array.isArray(assets) || assets.length === 0) return res.status(400).json({ error: 'assets array required' })

      // 1. Download & commit each asset to GitHub
      const savedPaths = []
      for (const asset of assets) {
        const url = asset.imageUrl || asset.videoUrl
        if (!url) continue
        const isVideo = !!asset.videoUrl
        const ext     = isVideo ? 'mp4' : 'jpg'
        const filename = `${platform}-${asset.id}-${Date.now()}.${ext}`
        const imagePath = `public/images/${productId}/generated/${filename}`

        let buffer
        try {
          const fetched = await fetch(url, { headers: { 'User-Agent': 'JAYL-Store/1.0' }, signal: AbortSignal.timeout(30_000) })
          if (!fetched.ok) continue
          buffer = Buffer.from(await fetched.arrayBuffer())
        } catch { continue }

        let sha = null
        try { const f = await ghGet(imagePath, githubToken); sha = f.sha } catch {}
        await ghPut(imagePath, buffer.toString('base64'), sha, `admin: publish ${platform} asset for ${productId}`, githubToken)
        savedPaths.push({ path: `/images/${productId}/generated/${filename}`, isVideo })
      }

      if (savedPaths.length === 0) return res.status(500).json({ error: 'No assets could be saved' })

      // 2. Update product: heroImages + SEO + socialCopy
      const { products, sha: prodSha, previousCount } = await readAdminProducts(githubToken)
      const idx = products.findIndex(p => p.id === productId)
      if (idx < 0) return res.status(404).json({ error: 'Product not found' })

      const existing = products[idx]
      const newImages  = savedPaths.filter(p => !p.isVideo).map(p => p.path)
      const newVideos  = savedPaths.filter(p => p.isVideo).map(p => p.path)
      const heroImages = [...new Set([...(existing.heroImages || []), ...newImages])].slice(0, 6)

      const updated = {
        ...existing,
        heroImages,
        ...(newVideos.length > 0 ? { heroVideo: newVideos[0] } : {}),
        // SEO fields from copy (only overwrite if provided)
        ...(copy.seoTitle        ? { seoTitle:       copy.seoTitle        } : {}),
        ...(copy.seoDescription  ? { seoDescription: copy.seoDescription  } : {}),
        ...(copy.altText         ? { altText:         copy.altText         } : {}),
        // Per-platform copy
        socialCopy: {
          ...(existing.socialCopy || {}),
          [platform]: {
            caption:   copy.caption   || '',
            hashtags:  copy.hashtags  || '',
            altText:   copy.altText   || '',
            updatedAt: new Date().toISOString(),
          },
        },
        updatedAt: new Date().toISOString(),
      }
      products[idx] = updated
      await writeAdminProducts(products, prodSha, `admin: publish ${platform} assets for ${productId}`, githubToken, previousCount)

      return res.status(200).json({ ok: true, savedPaths, heroImages, updatedProduct: updated })
    }

    // ── generate-copy ─────────────────────────────────────────────────────────
    if (action === 'generate-copy') {
      const { productName, productType, collection, social, selectedAssets } = data
      const anthropicKey = (process.env.ANTHROPIC_API_KEY || '').trim()
      if (!anthropicKey) return res.status(500).json({ error: 'ANTHROPIC_API_KEY not configured' })

      const socialLabels = {
        tiktok: 'TikTok', instagram: 'Instagram', pinterest: 'Pinterest',
        facebook: 'Facebook', site: 'Website/Etsy', youtube: 'YouTube',
      }
      const productLabels = {
        tshirt: 'T-Shirt', mug: 'Mug', art: 'Art Print', tote: 'Tote Bag',
      }
      const socialLabel   = socialLabels[social]   || social
      const productLabel  = productLabels[productType] || productType
      const assetsCount   = Array.isArray(selectedAssets) ? selectedAssets.length : 0

      const systemPrompt = `You are a creative copywriter for JAYL, a print-on-demand lifestyle brand.
Write compelling, platform-appropriate copy for social media and e-commerce.
Always respond with valid JSON only, no markdown, no explanation.`

      const userPrompt = `Write copy for this product:
- Product: "${productName}"
- Type: ${productLabel}
- Collection: ${collection || 'General'}
- Platform: ${socialLabel}
- Number of selected assets: ${assetsCount}

Return a JSON object with these exact keys:
{
  "caption": "engaging platform-native caption (1-3 sentences, natural voice for ${socialLabel})",
  "hashtags": "10-15 relevant hashtags as a single string",
  "altText": "descriptive alt text for accessibility (1 sentence)",
  "seoTitle": "SEO-optimized product title (under 60 chars)",
  "seoDescription": "SEO meta description (under 160 chars)",
  "etsyTitle": "Etsy listing title (under 140 chars, include key terms)",
  "etsyTags": "13 comma-separated Etsy tags"
}`

      const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-haiku-4-5',
          max_tokens: 1024,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
        }),
      })
      const anthropicData = await anthropicRes.json()
      if (!anthropicRes.ok) {
        return res.status(500).json({ error: anthropicData.error?.message || 'Claude API error' })
      }
      const raw = anthropicData.content?.[0]?.text || '{}'
      let copy
      try {
        copy = JSON.parse(raw)
      } catch {
        // Try to extract JSON from response
        const match = raw.match(/\{[\s\S]*\}/)
        copy = match ? JSON.parse(match[0]) : {}
      }
      return res.status(200).json({ copy })
    }

    // ── revenue-stats ─────────────────────────────────────────────────────────
    if (action === 'revenue-stats') {
      const stripeKey = process.env.STRIPE_SECRET_KEY
      if (!stripeKey) return res.status(500).json({ error: 'STRIPE_SECRET_KEY not configured' })

      // Fetch up to 300 succeeded PaymentIntents (3 pages of 100)
      let allPIs = []
      let startingAfter = null
      for (let page = 0; page < 3; page++) {
        const params = new URLSearchParams({ limit: '100', 'expand[]': 'data.metadata' })
        if (startingAfter) params.set('starting_after', startingAfter)
        const r = await fetch(`https://api.stripe.com/v1/payment_intents?${params}`, {
          headers: { Authorization: `Bearer ${stripeKey}` },
        })
        const d = await r.json()
        if (!r.ok) throw new Error(`Stripe: ${d.error?.message || r.status}`)
        const succeeded = (d.data || []).filter(pi => pi.status === 'succeeded')
        allPIs = allPIs.concat(succeeded)
        if (!d.has_more) break
        startingAfter = d.data[d.data.length - 1]?.id
      }

      // Import all products from GitHub for printCost + collection lookup.
      // Il fallback a [] resta solo qui: questo percorso LEGGE e basta (report
      // dei ricavi), non riscrive mai il catalogo — al massimo un printCost
      // manca dal report. Ovunque si scriva, readAdminProducts deve lanciare.
      const { products: adminProds } = await readAdminProducts(githubToken).catch(() => ({ products: [] }))
      const productMap = {}
      adminProds.forEach(p => { productMap[p.id] = p })

      // Also import static products for collection/name fallback
      // (we can't import frontend data server-side, so use metadata product name)

      const now  = new Date()
      const byProduct    = {}
      const byCollection = {}
      const byMonth      = {}
      let totalRevenue = 0
      let totalOrders  = 0

      for (const pi of allPIs) {
        if (!pi.amount) continue
        const amount    = pi.amount            // cents
        const createdAt = new Date(pi.created * 1000)
        const monthKey  = `${createdAt.getFullYear()}-${String(createdAt.getMonth() + 1).padStart(2, '0')}`

        totalRevenue += amount
        totalOrders  += 1

        // Monthly trend
        byMonth[monthKey] = (byMonth[monthKey] || { revenue: 0, orders: 0 })
        byMonth[monthKey].revenue += amount
        byMonth[monthKey].orders  += 1

        // Per-product aggregation
        let items = []
        try { items = decodeItemsFromMetadata(pi.metadata?.items) } catch {}
        if (!items.length) {
          // Fallback: attribute to unknown
          const key = '__unknown__'
          byProduct[key] = byProduct[key] || { productId: key, name: 'Other / Unknown', collection: '', revenue: 0, orders: 0, printCost: 0 }
          byProduct[key].revenue += amount
          byProduct[key].orders  += 1
        } else {
          for (const item of items) {
            const pid   = item.productId || '__unknown__'
            const pdata = productMap[pid] || {}
            if (!byProduct[pid]) {
              byProduct[pid] = {
                productId:  pid,
                name:       item.product?.name || pdata.name || pid,
                collection: pdata.collection  || item.product?.collection || '',
                revenue:    0,
                orders:     0,
                printCost:  pdata.printCost   || 0,
              }
            }
            // Attribute full PI amount to first item if multi-item (approximation)
            byProduct[pid].revenue += Math.round(amount / items.length)
            byProduct[pid].orders  += item.quantity || 1
          }

          // Collections
          for (const item of items) {
            const pid  = item.productId || '__unknown__'
            const coll = productMap[pid]?.collection || 'General'
            byCollection[coll] = byCollection[coll] || { collection: coll, revenue: 0, orders: 0 }
            byCollection[coll].revenue += Math.round(amount / items.length)
            byCollection[coll].orders  += 1
          }
        }
      }

      // Sort top products
      const topProducts = Object.values(byProduct)
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10)
        .map(p => ({
          ...p,
          margin:       p.printCost > 0 ? p.revenue - (p.printCost * p.orders) : null,
          marginPct:    p.printCost > 0 ? Math.round(((p.revenue - p.printCost * p.orders) / p.revenue) * 100) : null,
        }))

      const topCollections = Object.values(byCollection)
        .sort((a, b) => b.revenue - a.revenue)

      // Monthly trend: last 6 months
      const months = []
      for (let i = 5; i >= 0; i--) {
        const d   = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        months.push({ month: key, ...(byMonth[key] || { revenue: 0, orders: 0 }) })
      }

      return res.status(200).json({
        totalRevenue,
        totalOrders,
        aov:            totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0,
        topProducts,
        topCollections,
        monthlyTrend:  months,
      })
    }

    // ── generate-seo ─────────────────────────────────────────────────────────
    if (action === 'generate-seo') {
      const { productName, productType, collection, description, tags } = data
      const anthropicKey = (process.env.ANTHROPIC_API_KEY || '').trim()
      if (!anthropicKey) return res.status(500).json({ error: 'ANTHROPIC_API_KEY not configured' })

      const systemPrompt = `You are an Etsy SEO expert for JAYL, a premium print-on-demand art & lifestyle brand.
Your goal is to maximise organic search traffic on Etsy by crafting highly optimised titles, descriptions, and tags.
Rules:
- Etsy title: max 140 characters, start with the most searched keyword, include artistic style and product type.
- Etsy description: conversational, keyword-rich first paragraph, include materials/dimensions/use, 200-400 chars.
- Etsy tags: exactly 13 tags, each max 20 characters, no repeating words across tags, highly specific long-tail phrases.
- SEO title: max 60 characters, for web/Google.
- SEO description: max 160 characters, compelling meta description for web.
Always respond with valid JSON only, no markdown.`

      const userPrompt = `Generate complete Etsy + web SEO for this product:
- Name: "${productName}"
- Type: ${productType || 'art print'}
- Collection: ${collection || 'General'}
- Current description: ${description || 'N/A'}
- Current tags: ${(tags || []).join(', ') || 'N/A'}

Return JSON with these exact keys:
{
  "etsyTitle": "...",
  "etsyDescription": "...",
  "etsyTags": ["tag1","tag2",...],
  "seoTitle": "...",
  "seoDescription": "...",
  "altText": "..."
}`

      const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': anthropicKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-haiku-4-5',
          max_tokens: 1024,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
        }),
      })
      const anthropicData = await anthropicRes.json()
      if (!anthropicRes.ok) return res.status(500).json({ error: anthropicData.error?.message || 'Claude API error' })
      const raw = anthropicData.content?.[0]?.text || '{}'
      let seo
      try { seo = JSON.parse(raw) }
      catch { const m = raw.match(/\{[\s\S]*\}/); seo = m ? JSON.parse(m[0]) : {} }
      return res.status(200).json({ seo })
    }

    // ── upload-reference ──────────────────────────────────────────────────────
    if (action === 'upload-reference') {
      const { filename, dataUrl } = data
      if (!filename || !dataUrl) return res.status(400).json({ error: 'filename + dataUrl required' })

      const safeFilename = filename.replace(/[^a-zA-Z0-9_\-. ]/g, '').replace(/\s+/g, '-').slice(0, 80)
      const base64       = dataUrl.replace(/^data:[^;]+;base64,/, '')
      const blobToken    = process.env.BLOB_READ_WRITE_TOKEN

      if (blobToken) {
        // Deliberately asks for 'public' even though the store is private, so this
        // throws and falls through to the GitHub branch below. That is the desired
        // outcome: the reference url is rendered in an <img>, so it must be publicly
        // readable, and a private blob url would 401. Do not "fix" this to 'private'.
        try {
          const contentType = dataUrl.match(/^data:([^;]+);/)?.[1] || 'image/jpeg'
          const buffer      = Buffer.from(base64, 'base64')
          const { url } = await put(`references/${Date.now()}-${safeFilename}`, buffer, {
            access: 'public', token: blobToken, contentType,
          })
          return res.status(200).json({ ok: true, url, name: safeFilename })
        } catch (blobErr) {
          // Private Blob store or any other Blob error → fall through to GitHub
          console.warn('[upload-reference] Vercel Blob failed, using GitHub fallback:', blobErr.message)
        }
      }

      // Fallback: commit to GitHub under public/images/_refs/
      const filePath = `public/images/_refs/${safeFilename}`
      let existingSha = null
      try { const e = await ghGet(filePath, githubToken); existingSha = e.sha } catch {}
      const ghRes = await fetch(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodeURIComponent(filePath)}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${githubToken}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'X-GitHub-Api-Version': '2022-11-28' },
        body: JSON.stringify({ message: `refs: upload ${safeFilename}`, content: base64, branch: GITHUB_BRANCH, ...(existingSha ? { sha: existingSha } : {}) }),
      })
      if (!ghRes.ok) throw new Error(`GitHub upload failed: ${ghRes.status}`)
      const rawUrl = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/${filePath}`
      return res.status(200).json({ ok: true, url: rawUrl, name: safeFilename })
    }

    // ── list-queue ────────────────────────────────────────────────────────────
    if (action === 'list-queue') {
      const { items } = await readQueue(githubToken)
      return res.status(200).json({ items })
    }

    // ── save-queue-item ───────────────────────────────────────────────────────
    if (action === 'save-queue-item') {
      const { item } = data
      if (!item?.platform || !item?.scheduledAt) return res.status(400).json({ error: 'item.platform + item.scheduledAt required' })
      const { items, sha } = await readQueue(githubToken)
      const idx = items.findIndex(i => i.id === item.id)
      const now = new Date().toISOString()
      if (idx >= 0) {
        items[idx] = { ...items[idx], ...item, updatedAt: now }
      } else {
        items.push({ ...item, id: `queue-${Date.now()}`, status: 'pending', createdAt: now })
      }
      await writeQueue(items, sha, `[queue] Save item for ${item.platform}`, githubToken)
      return res.status(200).json({ ok: true })
    }

    // ── delete-queue-item ─────────────────────────────────────────────────────
    if (action === 'delete-queue-item') {
      const { itemId } = data
      const { items, sha } = await readQueue(githubToken)
      const filtered = items.filter(i => i.id !== itemId)
      await writeQueue(filtered, sha, `[queue] Delete item ${itemId}`, githubToken)
      return res.status(200).json({ ok: true })
    }

    // ── publish-queue-item ────────────────────────────────────────────────────
    if (action === 'publish-queue-item') {
      const { itemId } = data
      const { items, sha } = await readQueue(githubToken)
      const item = items.find(i => i.id === itemId)
      if (!item) return res.status(404).json({ error: 'Queue item not found' })

      const baseUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000'
      const result = await fetch(`${baseUrl}/api/publish-social`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: ADMIN_PASSWORD, platform: item.platform,
          imageUrl: item.imageUrl, videoUrl: item.videoUrl,
          caption: item.caption, hashtags: item.hashtags,
          altText: item.altText, title: item.title,
          description: item.description, link: item.link,
        }),
      }).then(r => r.json())

      const idx = items.findIndex(i => i.id === itemId)
      items[idx] = {
        ...item,
        status:      result.ok ? 'published' : 'failed',
        publishedAt: result.ok ? new Date().toISOString() : null,
        error:       result.ok ? null : (result.error || 'Unknown error'),
      }
      await writeQueue(items, sha, `[queue] Publish item ${itemId}`, githubToken)
      return res.status(200).json(result)
    }

    // ── list-assets ───────────────────────────────────────────────────────────
    if (action === 'list-assets') {
      const { productId } = data
      const { assets } = await readAssets(githubToken)
      const filtered = productId ? assets.filter(a => a.productId === productId) : assets
      return res.status(200).json({ assets: filtered })
    }

    // ── save-asset ────────────────────────────────────────────────────────────
    if (action === 'save-asset') {
      const { assetUrl, productId, type = 'image', platform = '', caption = '', hashtags = '' } = data
      if (!assetUrl || !productId) return res.status(400).json({ error: 'assetUrl + productId required' })

      const blobToken = process.env.BLOB_READ_WRITE_TOKEN
      let finalUrl = assetUrl

      if (blobToken) {
        // Fetch and re-upload to Vercel Blob for permanent storage
        const assetRes = await fetch(assetUrl)
        if (!assetRes.ok) throw new Error(`Cannot fetch asset: ${assetRes.status}`)
        const buffer      = Buffer.from(await assetRes.arrayBuffer())
        const contentType = assetRes.headers.get('content-type') || (type === 'video' ? 'video/mp4' : 'image/jpeg')
        const ext         = type === 'video' ? 'mp4' : contentType.includes('png') ? 'png' : 'jpg'
        const filename    = `assets/${productId}/${Date.now()}.${ext}`
        // 'public' on purpose: this url is handed to social platforms and rendered
        // in the admin, so it has to be readable without a token. See upload-reference.
        const { url } = await put(filename, buffer, { access: 'public', token: blobToken, contentType })
        finalUrl = url
      }

      const { assets, sha } = await readAssets(githubToken)
      const asset = {
        id:        `asset-${Date.now()}`,
        productId,
        type,
        platform,
        blobUrl:   finalUrl,
        caption,
        hashtags,
        createdAt: new Date().toISOString(),
      }
      assets.unshift(asset)
      await writeAssets(assets, sha, `[assets] Save ${type} for ${productId}`, githubToken)
      return res.status(200).json({ ok: true, asset })
    }

    // ── delete-asset ──────────────────────────────────────────────────────────
    if (action === 'delete-asset') {
      const { assetId } = data
      const { assets, sha } = await readAssets(githubToken)
      const target = assets.find(a => a.id === assetId)
      if (!target) return res.status(404).json({ error: 'Asset not found' })

      // Delete from Vercel Blob if it was stored there
      const blobToken = process.env.BLOB_READ_WRITE_TOKEN
      if (blobToken && target.blobUrl?.includes('blob.vercel-storage.com')) {
        await blobDel(target.blobUrl, { token: blobToken }).catch(() => {})
      }

      const filtered = assets.filter(a => a.id !== assetId)
      await writeAssets(filtered, sha, `[assets] Delete asset ${assetId}`, githubToken)
      return res.status(200).json({ ok: true })
    }

    // ── send-review-request ─────────────────────────────────────────────────
    if (action === 'send-review-request') {
      const { orderId, email: customerEmail, customerName, productNames } = data
      if (!orderId?.trim() || !customerEmail?.trim()) {
        return res.status(400).json({ error: 'orderId and email are required' })
      }
      const { buildReviewRequestEmail } = await import('./_lib/email.js')
      const { subject, html } = buildReviewRequestEmail({
        customerName: customerName || '',
        orderId:      orderId.trim(),
        productNames: Array.isArray(productNames) ? productNames : [],
      })
      const result = await sendEmail({ to: customerEmail.trim(), subject, html })
      if (!result.ok) return res.status(500).json({ error: result.error })
      return res.status(200).json({ ok: true })
    }

    // ── get-drop ─────────────────────────────────────────────────────────────
    if (action === 'get-drop') {
      const file = await ghGet(DROP_CONFIG_PATH, githubToken)
      const raw  = Buffer.from(file.content, 'base64').toString('utf-8')
      let cfg
      try {
        cfg = parseDropConfig(raw)
      } catch (e) {
        // Il file non è più machine-parseable (es. modificato a mano). Meglio
        // fermarsi qui con un errore chiaro che lasciar credere al pannello di
        // avere una configurazione valida.
        return res.status(500).json({ error: e.message })
      }
      return res.status(200).json({ ok: true, drop: cfg, sha: file.sha })
    }

    // ── save-drop ────────────────────────────────────────────────────────────
    if (action === 'save-drop') {
      const { drop: nextDrop, sha } = data
      // Valida la FORMA (id/number/title, productIds array, date coerenti,
      // cap/caps interi positivi, prezzi interi, released array) — le stesse
      // regole di scripts/test-drop-config.js, condivise via drop-config.js
      // così non possono divergere. Un payload che passa qui ma fallirebbe
      // comunque quel test bloccherebbe ogni deploy futuro finché qualcuno
      // non ripara il file a mano su GitHub: meglio rifiutarlo ora, con un
      // messaggio che nomina il campo, che scoprirlo al prossimo prebuild.
      const validation = validateDropConfig(nextDrop)
      if (!validation.ok) {
        return res.status(400).json({ error: validation.error })
      }
      const source = serializeDropConfig(nextDrop)
      const result = await ghPut(DROP_CONFIG_PATH, source, sha, `[drop] update ${nextDrop.current?.id || ''}`, githubToken)
      // La Contents API richiede lo sha del blob CORRENTE ad ogni PUT e 409a
      // su mismatch. Se non restituissimo lo sha aggiornato, un secondo save
      // nella stessa sessione userebbe quello ormai stantio e fallirebbe con
      // un errore GitHub grezzo — vedi DropTab.jsx, che lo salva per il
      // prossimo giro.
      return res.status(200).json({ ok: true, sha: result?.content?.sha })
    }

    // ── close-drop ───────────────────────────────────────────────────────────
    if (action === 'close-drop') {
      const file = await ghGet(DROP_CONFIG_PATH, githubToken)
      const raw  = Buffer.from(file.content, 'base64').toString('utf-8')
      let cfg
      try {
        cfg = parseDropConfig(raw)
      } catch (e) {
        return res.status(500).json({ error: e.message })
      }
      const ids = cfg.current?.productIds || []
      // Drop già chiuso ma con un drop "auto" in coda: non è un no-op, è il
      // momento di far partire il successivo.
      const pending = ids.length === 0 ? pickDueDrop(cfg, new Date()) : null
      if (ids.length === 0 && !pending?.entry) {
        // Già chiuso — un doppio click, un retry su una richiesta lenta, o
        // una seconda scheda admin rimasta aperta. Non scrivere: sovrascrivere
        // `previous` qui lo svuoterebbe, distruggendo l'unico motivo per cui
        // esiste (il fallback della home fra un drop e l'altro non sarebbe
        // più mai vuoto). No-op idempotente.
        return res.status(200).json({ ok: true, released: cfg.released || [], sha: file.sha, noop: true })
      }
      if (ids.length > 0) {
        cfg.released = [...new Set([...(cfg.released || []), ...ids])]
        // Conserva il drop chiuso: fra un drop e l'altro la home lo mostra
        // marcato invece di svuotarsi. Senza questo, DropPanels non renderizza niente.
        cfg.previous = { number: cfg.current?.number, title: cfg.current?.title, productIds: ids }
        cfg.past     = archiveDrop(cfg, cfg.current)
        cfg.current  = { ...cfg.current, productIds: [] }
      }

      // Subentro immediato del programmato, quando ce n'è uno dovuto.
      // Chiudere un drop e lasciare la vetrina vuota fino al prossimo giro di
      // cron è il buco che si vedeva in home come "DROP CLOSED" per ore: qui
      // l'admin ha appena dichiarato finito il drop, quindi il momento giusto
      // per far partire il successivo è adesso, non domattina. pickDueDrop
      // decide con le stesse regole del cron (niente promozione di un drop che
      // apre fra giorni: quello resta programmato e parte alla sua data).
      let chained = null
      const due = pickDueDrop(cfg, new Date())
      if (due.entry) {
        const nextCfg = promoteDrop(cfg, due.index, new Date())
        const check = validateDropConfig(nextCfg)
        if (check.ok) {
          cfg = nextCfg
          chained = { id: due.entry.id, number: due.entry.number, title: due.entry.title, startsAt: due.entry.startsAt }
        }
        // Se non valida non si blocca la chiusura: il drop resta chiuso (che è
        // quello che l'admin ha chiesto) e il programmato resta in coda, dove
        // il pannello lo mostra e si può correggere.
      }

      const source = serializeDropConfig(cfg)
      const message = chained
        ? `[drop] close drop → listino, subentra drop ${chained.number}`
        : '[drop] close drop → listino'
      const result = await ghPut(DROP_CONFIG_PATH, source, file.sha, message, githubToken)
      return res.status(200).json({ ok: true, released: cfg.released, chained, sha: result?.content?.sha })
    }

    // ── release-product ──────────────────────────────────────────────────────
    if (action === 'release-product') {
      const { productId } = data
      if (!productId) return res.status(400).json({ error: 'productId required' })
      const file = await ghGet(DROP_CONFIG_PATH, githubToken)
      const raw  = Buffer.from(file.content, 'base64').toString('utf-8')
      let cfg
      try {
        cfg = parseDropConfig(raw)
      } catch (e) {
        return res.status(500).json({ error: e.message })
      }
      // productState() controlla `current` PRIMA di `released`: un id presente
      // in entrambi resta DROP, e dopo endsAt il checkout risponde "il drop è
      // chiuso" invece di vendere a prezzo listino. Raggiungibile da due
      // schede admin non sincronizzate o da una chiamata diretta — il filtro
      // del vault in DropTab protegge solo una scheda appena caricata.
      if (cfg.current?.productIds?.includes(productId)) {
        return res.status(400).json({
          error: `${productId} è ancora nel drop corrente — chiudi il drop o rimuovilo dai pezzi prima di rilasciarlo in listino`,
        })
      }
      cfg.released = [...new Set([...(cfg.released || []), productId])]
      const source = serializeDropConfig(cfg)
      const result = await ghPut(DROP_CONFIG_PATH, source, file.sha, `[drop] release ${productId}`, githubToken)
      return res.status(200).json({ ok: true, released: cfg.released, sha: result?.content?.sha })
    }

    return res.status(400).json({ error: `Unknown action: ${action}` })

  } catch (err) {
    console.error('[admin]', action, err.message)
    return res.status(500).json({ error: err.message })
  }
}
