import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'

const workerPath = new URL('../dist/service-worker.js', import.meta.url)
const source = await readFile(workerPath, 'utf8')
assert.match(source, /sgancia-shell-[a-f0-9]{12}/, 'il build deve versionare la cache del shell')

const origin = 'https://sgancia.test'
const listeners = new Map()
const stores = new Map()
const absolute = (request) => new URL(typeof request === 'string' ? request : request.url, origin).href
const cacheFor = (name) => {
  if (!stores.has(name)) stores.set(name, new Map())
  const entries = stores.get(name)
  return {
    async put(request, response) { entries.set(absolute(request), response) },
    async match(request) { return entries.get(absolute(request)) },
  }
}
const caches = {
  async open(name) { return cacheFor(name) },
  async keys() { return [...stores.keys()] },
  async delete(name) { return stores.delete(name) },
  async match(request) {
    for (const entries of stores.values()) {
      const result = entries.get(absolute(request))
      if (result) return result
    }
    return undefined
  },
}
class FakeResponse {
  constructor(body, { ok = true, type = 'basic' } = {}) {
    this.body = body
    this.ok = ok
    this.type = type
  }
  clone() { return new FakeResponse(this.body, { ok: this.ok, type: this.type }) }
  async text() { return this.body }
}
let networkAvailable = true
const fetch = async (request) => {
  if (!networkAvailable) throw new Error('offline')
  const url = new URL(typeof request === 'string' ? request : request.url, origin)
  if (url.pathname === '/') {
    return new FakeResponse('<script src="/assets/index.js"></script><link href="/assets/app.css">')
  }
  if (url.pathname.startsWith('/assets/')) return new FakeResponse('asset:' + url.pathname)
  return new FakeResponse('static')
}
let claimed = false
let skipped = false
const self = {
  location: { origin },
  clients: { async claim() { claimed = true } },
  addEventListener(type, listener) { listeners.set(type, listener) },
  async skipWaiting() { skipped = true },
}
runInNewContext(source, { self, caches, fetch, URL, Response: FakeResponse, Promise })

const installTasks = []
listeners.get('install')({ waitUntil(task) { installTasks.push(task) } })
await Promise.all(installTasks)
assert.equal(await (await caches.match('/')).text(), '<script src="/assets/index.js"></script><link href="/assets/app.css">')
assert.ok(await caches.match('/assets/index.js'))
assert.ok(await caches.match('/assets/app.css'))
assert.ok(await caches.match('/manifest.webmanifest'))
assert.ok(await caches.match('/icon.svg'))
assert.equal([...stores.values()].some((entries) => [...entries.keys()].some((key) => key.includes('/api/'))), false)

let interceptedApi = false
listeners.get('fetch')({
  request: { method: 'GET', url: origin + '/api/v1/groups', mode: 'cors' },
  respondWith() { interceptedApi = true },
})
assert.equal(interceptedApi, false, 'le API non devono essere intercettate né messe in cache')

networkAvailable = false
let navigation
listeners.get('fetch')({
  request: { method: 'GET', url: origin + '/groups/123', mode: 'navigate' },
  respondWith(response) { navigation = response },
})
assert.equal(await (await navigation).text(), '<script src="/assets/index.js"></script><link href="/assets/app.css">')

await cacheFor('sgancia-private-old-account').put('/private', new FakeResponse('private'))
await cacheFor('unrelated-cache').put('/keep', new FakeResponse('keep'))
const messageTasks = []
listeners.get('message')({
  data: { type: 'CLEAR_PRIVATE_CACHES' },
  waitUntil(task) { messageTasks.push(task) },
})
await Promise.all(messageTasks)
assert.equal(stores.has('sgancia-private-old-account'), false)
assert.equal(stores.has('unrelated-cache'), true)

await cacheFor('sgancia-shell-old').put('/old', new FakeResponse('old'))
const activateTasks = []
listeners.get('activate')({ waitUntil(task) { activateTasks.push(task) } })
await Promise.all(activateTasks)
assert.equal(stores.has('sgancia-shell-old'), false)
assert.equal(claimed, true)

listeners.get('message')({ data: { type: 'ACTIVATE_UPDATE' } })
await Promise.resolve()
assert.equal(skipped, true)
console.log('PWA service worker: cache shell, fallback offline, API esclusa, pulizia privata e attivazione aggiornamento verificati.')
