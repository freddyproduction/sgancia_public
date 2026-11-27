const SHELL_CACHE = 'sgancia-shell-__APP_CACHE_VERSION__'
const PRIVATE_CACHE_PREFIX = 'sgancia-private-'

async function cacheShell() {
  const response = await fetch('/', { cache: 'reload' })
  if (!response.ok || response.type !== 'basic') {
    throw new Error('Impossibile preparare la schermata iniziale offline.')
  }

  const cache = await caches.open(SHELL_CACHE)
  await cache.put('/', response.clone())

  const html = await response.text()
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)]
    .map((match) => match[1])

  await Promise.all(assets.map(async (path) => {
    const asset = await fetch(path, { cache: 'reload' })
    if (!asset.ok || asset.type !== 'basic') {
      throw new Error('Impossibile preparare le risorse statiche offline.')
    }
    await cache.put(path, asset)
  }))

  await Promise.all(['/manifest.webmanifest', '/icon.svg'].map(async (path) => {
    const shellAsset = await fetch(path, { cache: 'reload' })
    if (shellAsset.ok && shellAsset.type === 'basic') {
      await cache.put(path, shellAsset)
    }
  }))
}

async function clearPrivateCaches() {
  const names = await caches.keys()
  await Promise.all(
    names
      .filter((name) => name.startsWith(PRIVATE_CACHE_PREFIX))
      .map((name) => caches.delete(name)),
  )
}

self.addEventListener('install', (event) => {
  event.waitUntil(cacheShell())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(
      names
        .filter((name) => name.startsWith('sgancia-shell-') && name !== SHELL_CACHE)
        .map((name) => caches.delete(name)),
    )
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'ACTIVATE_UPDATE') {
    self.skipWaiting()
  }
  if (event.data?.type === 'CLEAR_PRIVATE_CACHES') {
    event.waitUntil(clearPrivateCaches())
  }
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)

  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/health/')
  ) {
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request)
        if (response.ok && response.type === 'basic') {
          const cache = await caches.open(SHELL_CACHE)
          await cache.put('/', response.clone())
        }
        return response
      } catch {
        const cachedShell = await caches.match('/')
        return cachedShell || Response.error()
      }
    })())
    return
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE)
      const cachedAsset = await cache.match(request)
      if (cachedAsset) return cachedAsset

      const response = await fetch(request)
      if (response.ok && response.type === 'basic') {
        await cache.put(request, response.clone())
      }
      return response
    })())
    return
  }

  if (url.pathname === '/manifest.webmanifest' || url.pathname === '/icon.svg') {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE)
      const cachedAsset = await cache.match(request)
      if (cachedAsset) return cachedAsset

      const response = await fetch(request)
      if (response.ok && response.type === 'basic') {
        await cache.put(request, response.clone())
      }
      return response
    })())
  }
})
