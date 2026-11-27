import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const target = process.env.SGANCIA_OFFLINE_URL
if (!target || new URL(target).port !== '4173' || !['localhost', '127.0.0.1'].includes(new URL(target).hostname)) {
  throw new Error('Usa soltanto il preview QA locale su localhost:4173; mai dati di un’installazione reale.')
}

const user = { id: 'qa-user', name: 'Ada QA', email: 'ada@example.test', admin: false, totp: false, theme: 'light' }
const detail = {
  id: 'qa-group', name: 'Gruppo sintetico', currency: 'EUR', state: 'active', description: '', icon: '🍝', image_url: null,
  metadata_version: 1, smart_balances: false, role: 'owner', my_participant: 'person-a',
  participants: [
    { id: 'person-a', name: 'Ada QA', virtual: false, role: 'owner', active: true },
    { id: 'person-b', name: 'Bea QA', virtual: false, role: 'member', active: true },
  ],
}
const expenses = [
  { id: 'public-1', title: 'Pranzo pubblico sintetico', date: '2026-11-25', category: 'Cibo', description: '', total: 1200, tags: [], secret: false },
  { id: 'private-1', title: 'TEST PRIVATO DA NON CACHE', date: '2026-11-25', category: 'Altro', description: '', total: 900, tags: [], secret: true },
]
let offline = false
let rejectNext = true
const created = []

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext()
const page = await context.newPage()
page.setDefaultTimeout(5000)
const browserErrors = []
page.on('pageerror', (error) => browserErrors.push(error.message))
await page.route('**/api/v1/**', async (route) => {
  if (offline) return route.abort('internetdisconnected')
  const request = route.request()
  const url = new URL(request.url())
  const path = url.pathname.replace('/api/v1', '')
  const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

  if (path === '/setup/status') return json({ configured: true })
  if (path === '/auth/me') return json(user)
  if (path === '/groups') return json([detail])
  if (path === '/overview') return json({ totals: [], people: [] })
  if (path === '/auth/sessions' || path === '/account/payment-methods' || path === '/auth/passkeys' || path === '/auth/installation-passkeys') return json([])
  if (path === '/groups/qa-group' && request.method() === 'GET') return json(detail)
  if (path === '/groups/qa-group/expenses' && request.method() === 'GET') return json(expenses)
  if (path === '/groups/qa-group/finance') return json({ summary: { expenses_total: 1200, paid: 600, owed: 600, sent: 0, received: 0, balance: 0, receivable: 0, payable: 0 }, transfers: [] })
  if (path === '/notifications') return json({ items: [], unread: 0 })
  if (path === '/auth/sessions') return json([])
  if (path === '/groups/qa-group/expenses' && request.method() === 'POST') {
    const body = request.postDataJSON()
    created.push({ body, key: request.headers()['idempotency-key'] })
    const status = rejectNext ? 403 : 201
    rejectNext = false
    return json(status === 201 ? { id: 'new-expense', total: 1850, version: 1 } : { detail: 'Permesso gruppo revocato' }, status)
  }
  if (path === '/groups/qa-group/categories') return json({ categories: [] })
  if (path.startsWith('/auth/')) return json({})
  return json({})
})

try {
  await page.goto(target)
  await page.getByRole('heading', { name: /Ciao,/ }).waitFor()
  await page.getByRole('button', { name: 'Impostazioni', exact: true }).click()
  await page.getByRole('heading', { name: 'Dati offline su questo browser' }).waitFor()
  await page.getByLabel('Gruppo sintetico · EUR', { exact: true }).check()
  await page.getByLabel('Codice offline separato').fill('QA-frase-offline-2026')
  await page.getByLabel('Ripeti il codice offline').fill('QA-frase-offline-2026')
  await page.getByRole('button', { name: 'Prepara o aggiorna dati offline' }).click()
  await page.getByText('Dati offline aggiornati per 1 gruppo.').waitFor()

  const saved = await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('sgancia-offline-vault', 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    return await new Promise((resolve, reject) => {
      const request = db.transaction('vault', 'readonly').objectStore('vault').get('active')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  })
  assert.ok(saved?.ciphertext)
  assert.equal(JSON.stringify(saved).includes('TEST PRIVATO DA NON CACHE'), false)

  offline = true
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('heading', { name: 'Apri i tuoi dati cifrati' }).waitFor()
  await page.getByLabel('Codice offline').fill('QA-frase-offline-2026')
  await page.getByRole('button', { name: 'Sblocca dati offline' }).click()
  await page.getByText('Pranzo pubblico sintetico').waitFor()
  assert.equal(await page.getByText('TEST PRIVATO DA NON CACHE').count(), 0)

  await page.getByLabel('Per cosa avete speso?').fill('Cena offline')
  await page.getByLabel(/Importo \(/).fill('18,50')
  await page.getByRole('button', { name: 'Salva solo nella coda offline' }).click()
  await page.getByText('Spesa aggiunta alla coda cifrata.').waitFor()
  assert.equal(await page.getByText('Cena offline').count(), 1)

  offline = false
  await context.setOffline(false)
  await page.getByRole('button', { name: 'Torna all’accesso online' }).click()
  await page.getByRole('heading', { name: /Ciao,/ }).waitFor()
  await page.getByRole('button', { name: 'Impostazioni', exact: true }).click()
  await page.getByLabel('Codice per sbloccare la coda').fill('QA-frase-offline-2026')
  await page.getByRole('button', { name: 'Sblocca e sincronizza' }).click()
  await page.getByText('Le spese in conflitto sono rimaste in attesa di una tua verifica.').waitFor()
  const conflict = page.locator('.offline-queue .session-row').filter({ hasText: 'Cena offline' })
  await conflict.getByRole('button', { name: 'Aggiorna gruppo e ricrea' }).waitFor()
  await page.getByLabel('Codice per sbloccare la coda').fill('QA-frase-offline-2026')
  await conflict.getByRole('button', { name: 'Aggiorna gruppo e ricrea' }).click()
  await page.getByText('Gruppo aggiornato. Sblocca la cache e sincronizza per inviare la nuova versione della spesa.').waitFor()
  await page.getByLabel('Codice per sbloccare la coda').fill('QA-frase-offline-2026')
  await page.getByRole('button', { name: 'Sblocca e sincronizza' }).click()
  await page.getByText('1 spesa sincronizzata.').waitFor()
  assert.equal(created.length, 2)
  assert.notEqual(created[0].key, created[1].key, 'conflict retry gets a fresh idempotency key')
  for (const request of created) {
    assert.ok(request.key?.length >= 8)
    assert.equal(request.body.audience, null)
    assert.equal(request.body.items[0].mode, 'equal')
    assert.deepEqual(Object.keys(request.body.items[0].shares).sort(), ['person-a', 'person-b'])
    assert.equal(request.body.items[0].payers['person-a'], '')
  }
  assert.deepEqual(browserErrors, [])
  console.log('Offline PWA: opt-in, cifratura, filtro spese riservate, coda locale e sincronizzazione idempotente verificati.')
} finally {
  await browser.close()
}
