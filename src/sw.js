// Build step (vite.config.ts) prepends FILES, everything the game needs, and CACHE, a name that changes with them.
const PREFIX = 'spellkeep-'
const mine = () => caches.open(CACHE)

self.addEventListener('install', (e) => {
  self.skipWaiting()
  // no-cache: asks the server, but unchanged files are not downloaded again.
  e.waitUntil(mine().then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))))
})
self.addEventListener('activate', (e) => {
  // Other pages may share this origin: only our own old versions go.
  const old = (k) => k.startsWith(PREFIX) && k !== CACHE
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter(old).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

/** The page comes from the network so updates show at once; the stored one covers no signal or a very slow one. */
async function page(request) {
  const stored = await (await mine()).match('index.html')
  const fresh = fetch(request)
  if (!stored) return fresh
  fresh.catch(() => {})
  const slow = new Promise((ok) => setTimeout(ok, 3000, stored))
  return Promise.race([fresh, slow]).catch(() => stored)
}
async function file(request) {
  const hit = await (await mine()).match(request, { ignoreVary: true })
  if (!hit) return fetch(request)
  // Safari only plays audio from servers that answer ranges.
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '')
  if (!range) return hit
  const body = await hit.arrayBuffer()
  const from = +range[1]
  const to = Math.min(range[2] ? +range[2] : Infinity, body.byteLength - 1)
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${body.byteLength}` } })
  return new Response(body.slice(from, to + 1), {
    status: 206,
    headers: { 'Content-Type': hit.headers.get('Content-Type') ?? '', 'Content-Range': `bytes ${from}-${to}/${body.byteLength}`, 'Content-Length': String(to - from + 1) },
  })
}
self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  e.respondWith(request.mode === 'navigate' ? page(request) : file(request))
})
