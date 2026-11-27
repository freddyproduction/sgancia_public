import {intlLocale} from './i18n'
import {translateStatic} from "./i18n"
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, send, ApiError, money, currencyExponent, type Detail, type Group, type Person, type User } from './api'
import {
  decryptOfflineVault,
  deleteOfflineVault,
  encryptOfflineVault,
  readOfflineVault,
  validOfflinePin,
  writeOfflineVault,
  type EncryptedOfflineVault,
} from './offlineVault'

type OfflineExpense = {
  id: string
  title: string
  date: string
  category: string
  description: string
  total: number
  tags: string[]
  secret?: boolean
}

type OfflineGroup = {
  id: string
  name: string
  currency: string
  state: string
  icon: string
  myParticipant: string
  participants: Person[]
  expenses: OfflineExpense[]
}

type OfflineExpenseBody = {
  title: string
  description: string
  date: string
  category: string
  currency: null
  tags: string[]
  remember_expressions: false
  payers: Record<string, string>
  items: { title: string; amount: string; mode: 'equal'; shares: Record<string, string>; payers: Record<string, string> }[]
  audience: null
}

type QueuedExpense = {
  idempotencyKey: string
  groupId: string
  currency: string
  createdAt: string
  body: OfflineExpenseBody
  status: 'pending' | 'conflict'
  error?: string
}

type OfflineVaultData = {
  version: 1
  userId: string
  userName: string
  savedAt: string
  groups: OfflineGroup[]
  queue: QueuedExpense[]
}

const isoDate = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function useOnlineStatus() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])
  return online
}

function createBody(detail: Detail, queued: Pick<OfflineExpenseBody, 'title' | 'description' | 'date' | 'category' | 'items'>): OfflineExpenseBody {
  const participants = detail.participants.filter((person) => !person.merged_into && person.active !== false)
  const shares = Object.fromEntries(participants.map((person) => [person.id, '1']))
  return {
    title: queued.title,
    description: queued.description,
    date: queued.date,
    category: queued.category,
    currency: null,
    tags: [],
    remember_expressions: false,
    payers: {},
    items: [{
      title: queued.items[0]?.title || queued.title,
      amount: queued.items[0]?.amount ?? '',
      mode: 'equal',
      shares,
      payers: { [detail.my_participant]: '' },
    }],
    audience: null,
  }
}

async function collectGroup(groupId: string): Promise<OfflineGroup> {
  const [detail, expenses] = await Promise.all([
    api<Detail>(`/groups/${groupId}`),
    api<OfflineExpense[]>(`/groups/${groupId}/expenses`),
  ])
  return {
    id: detail.id,
    name: detail.name,
    currency: detail.currency,
    state: detail.state,
    icon: detail.icon,
    myParticipant: detail.my_participant,
    participants: detail.participants
      .filter((person) => !person.merged_into && person.active !== false)
      .map(({ id, name, virtual, role, active }) => ({ id, name, virtual, role, active })),
    expenses: expenses
      .filter((expense) => expense.secret === false)
      .map(({ id, title, date, category, description, total, tags }) => ({ id, title, date, category, description, total, tags: tags ?? [] })),
  }
}

async function persistVault(pin: string, data: OfflineVaultData) {
  await writeOfflineVault(await encryptOfflineVault(pin, data))
}

function codeError(error: unknown) {
  if (error instanceof DOMException && error.name === 'OperationError') return 'Codice errato oppure cache non leggibile.'
  return error instanceof Error ? error.message : 'Operazione offline non riuscita.'
}

export function OfflineDataSettings({ user, groups }: { user: User; groups: Group[] }) {
  const online = useOnlineStatus()
  const [encrypted, setEncrypted] = useState<EncryptedOfflineVault | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [queue, setQueue] = useState<QueuedExpense[]>([])

  useEffect(() => {
    void readOfflineVault().then(setEncrypted).catch((cause) => setError(codeError(cause)))
  }, [])

  function toggle(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id])
  }

  async function prepare(event: FormEvent) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!selected.length) { setError('Scegli almeno un gruppo da tenere disponibile offline.'); return }
    if (!validOfflinePin(pin)) { setError('Usa un codice o una frase di almeno 12 caratteri.'); return }
    if (pin !== confirmPin) { setError('I due codici offline non coincidono.'); return }
    setBusy(true)
    try {
      let queued: QueuedExpense[] = []
      if (encrypted) {
        const previous = await decryptOfflineVault<OfflineVaultData>(pin, encrypted)
        if (previous.userId !== user.id) throw new Error('La cache appartiene a un altro account. Eliminala prima di prepararne una nuova.')
        queued = previous.queue
      }
      const selectedGroups = await Promise.all(selected.map(collectGroup))
      const data: OfflineVaultData = {
        version: 1,
        userId: user.id,
        userName: user.name,
        savedAt: new Date().toISOString(),
        groups: selectedGroups,
        queue: queued,
      }
      await persistVault(pin, data)
      if (navigator.storage?.persist) await navigator.storage.persist().catch(() => false)
      setEncrypted(await readOfflineVault())
      setQueue(data.queue)
      setSelected([])
      setPin('')
      setConfirmPin('')
      const groupNoun=selectedGroups.length===1?translateStatic('gruppo'):translateStatic('gruppi')
      setNotice(`Dati offline aggiornati per ${selectedGroups.length} ${groupNoun}.`)
    } catch (cause) {
      setError(codeError(cause))
    } finally {
      setBusy(false)
    }
  }

  async function unlockQueue(event: FormEvent) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!encrypted) { setError('Non hai ancora preparato una cache offline.'); return }
    setBusy(true)
    try {
      const data = await decryptOfflineVault<OfflineVaultData>(pin, encrypted)
      if (data.userId !== user.id) throw new Error('La cache offline appartiene a un altro account.')
      setQueue(data.queue)
      const pending = data.queue.filter((item) => item.status === 'pending')
      let sent = 0
      for (const item of pending) {
        try {
          const currentGroup = await api<Detail>(`/groups/${item.groupId}`)
          if (currentGroup.currency !== item.currency) throw new ApiError(409, `La valuta del gruppo è cambiata da ${item.currency} a ${currentGroup.currency}. Ricrea la spesa dopo aver controllato l’importo.`)
          await api(`/groups/${item.groupId}/expenses`, {
            ...send('POST', item.body),
            headers: { 'Idempotency-Key': item.idempotencyKey },
          })
          data.queue = data.queue.filter((candidate) => candidate.idempotencyKey !== item.idempotencyKey)
          sent += 1
        } catch (cause) {
          if (cause instanceof ApiError && [401, 403, 404, 409, 422].includes(cause.status)) {
            data.queue = data.queue.map((candidate) => candidate.idempotencyKey === item.idempotencyKey
              ? { ...candidate, status: 'conflict', error: cause.message }
              : candidate)
          } else {
            throw cause
          }
        }
        await persistVault(pin, data)
        setQueue(data.queue)
      }
      setEncrypted(await readOfflineVault())
      setPin('')
      const syncedExpense=sent===1?translateStatic('spesa sincronizzata'):translateStatic('spese sincronizzate')
      setNotice(sent
        ? `${sent} ${syncedExpense}. Controlla i saldi nel gruppo.`
        : data.queue.length ? 'Le spese in conflitto sono rimaste in attesa di una tua verifica.' : 'Non ci sono spese in attesa.')
    } catch (cause) {
      setError(codeError(cause))
    } finally {
      setBusy(false)
    }
  }

  async function refreshConflict(item: QueuedExpense) {
    setError('')
    setNotice('')
    if (!encrypted || !validOfflinePin(pin)) { setError('Inserisci il codice offline per sbloccare la coda.'); return }
    setBusy(true)
    try {
      const data = await decryptOfflineVault<OfflineVaultData>(pin, encrypted)
      if (data.userId !== user.id) throw new Error('La cache offline appartiene a un altro account.')
      const detail = await api<Detail>(`/groups/${item.groupId}`)
      if (!detail.participants.some((person) => person.id === detail.my_participant && !person.merged_into && person.active !== false)) {
        throw new Error('Questo account non ha più un partecipante attivo nel gruppo.')
      }
      const body = createBody(detail, item.body)
      if (detail.currency !== item.currency && !window.confirm(`La valuta del gruppo è cambiata da ${item.currency} a ${detail.currency}. L’importo ${body.items[0].amount} sarà interpretato nella nuova valuta. Vuoi ricreare la spesa?`)) return
      data.queue = data.queue.map((candidate) => candidate.idempotencyKey === item.idempotencyKey
        ? { ...candidate, idempotencyKey: crypto.randomUUID(), currency: detail.currency, body, status: 'pending', error: undefined }
        : candidate)
      await persistVault(pin, data)
      setEncrypted(await readOfflineVault())
      setQueue(data.queue)
      setPin('')
      setNotice('Gruppo aggiornato. Sblocca la cache e sincronizza per inviare la nuova versione della spesa.')
    } catch (cause) {
      setError(codeError(cause))
    } finally {
      setBusy(false)
    }
  }

  async function persistQueueUpdate(next: QueuedExpense[]) {
    if (!validOfflinePin(pin) || !encrypted) { setError('Inserisci il codice offline prima di modificare la coda.'); return }
    setBusy(true)
    setError('')
    try {
      const data = await decryptOfflineVault<OfflineVaultData>(pin, encrypted)
      if (data.userId !== user.id) throw new Error('La cache offline appartiene a un altro account.')
      data.queue = next
      await persistVault(pin, data)
      setEncrypted(await readOfflineVault())
      setQueue(next)
      setNotice('Modifica salvata nella cache cifrata.')
    } catch (cause) {
      setError(codeError(cause))
    } finally {
      setBusy(false)
    }
  }

  async function forget() {
    if (!window.confirm('Eliminare definitivamente i dati e le spese in coda conservati offline su questo browser?')) return
    setError('')
    try {
      await deleteOfflineVault()
      setEncrypted(null)
      setQueue([])
      setNotice('Dati offline eliminati da questo browser.')
    } catch (cause) {
      setError(codeError(cause))
    }
  }

  return <section className="panel settings-panel offline-settings">
    <h2>Dati offline su questo browser</h2>
    <p className="small muted">Funzione facoltativa. Scegli i gruppi: vengono salvate soltanto le spese pubbliche visibili. I dati restano cifrati con un codice separato; Sgancia non può recuperarlo. Una copia già memorizzata non può essere revocata dal server finché questo browser resta offline.</p>
    {encrypted && <p className="balanced" role="status">Cache cifrata presente. Inserisci il codice per consultare e sincronizzare l’eventuale coda.</p>}
    <form onSubmit={prepare}>
      <fieldset><legend>Gruppi da rendere disponibili</legend>
        {groups.length ? groups.filter((group) => group.state !== 'archived').map((group) => <label className="check" key={group.id}>
          <input type="checkbox" checked={selected.includes(group.id)} disabled={busy} onChange={() => toggle(group.id)}/>{group.name} · {group.currency}
        </label>) : <p className="small muted">Non hai gruppi attivi da salvare.</p>}
      </fieldset>
      <label>Codice offline separato<input type="password" autoComplete="new-password" minLength={12} value={pin} onChange={(event) => setPin(event.target.value)} disabled={busy} required/><span className="small muted">Almeno 12 caratteri; puoi usare una frase. Non coincide con la password di Sgancia.</span></label>
      <label>Ripeti il codice offline<input type="password" autoComplete="new-password" minLength={12} value={confirmPin} onChange={(event) => setConfirmPin(event.target.value)} disabled={busy} required/></label>
      <button className="secondary" disabled={busy || !groups.length}>{busy ? 'Salvataggio…' : 'Prepara o aggiorna dati offline'}</button>
    </form>
    {encrypted && <form className="offline-sync" onSubmit={unlockQueue}>
      <label>Codice per sbloccare la coda<input type="password" autoComplete="current-password" minLength={12} value={pin} onChange={(event) => setPin(event.target.value)} disabled={busy} required/></label>
      <button className="primary" disabled={busy || !online}>Sblocca e sincronizza</button>
      {!online && <p className="small muted">La sincronizzazione partirà quando tornerà la connessione.</p>}
    </form>}
    {!!queue.length && <div className="offline-queue"><h3>Spese non inviate</h3>{queue.map((item) => {
      const group = groups.find((candidate) => candidate.id === item.groupId)
      return <div className="session-row" key={item.idempotencyKey}>
        <div><b>{item.body.title}</b><p>{group?.name ?? translateStatic("Gruppo")} · {item.body.date} · {item.status === 'conflict' ? item.error ?? 'Da verificare' : 'In attesa'}</p></div>
        {item.status === 'conflict' && <button className="secondary" disabled={busy} onClick={() => void refreshConflict(item)}>Aggiorna gruppo e ricrea</button>}
        <button className="text-btn danger" disabled={busy} onClick={() => { if (window.confirm('Eliminare questa spesa dalla coda offline?')) void persistQueueUpdate(queue.filter((candidate) => candidate.idempotencyKey !== item.idempotencyKey)) }}>Elimina</button>
      </div>
    })}</div>}
    {error && <p className="error" role="alert">{error}</p>}{notice && <p className="success" role="status">{notice}</p>}
    {encrypted && <button className="text-btn danger" type="button" disabled={busy} onClick={() => void forget()}>Dimentica tutti i dati offline di questo browser</button>}
  </section>
}

export function OfflineAccess() {
  const online = useOnlineStatus()
  const [encrypted, setEncrypted] = useState<EncryptedOfflineVault | null>(null)
  const [pin, setPin] = useState('')
  const [vault, setVault] = useState<OfflineVaultData | null>(null)
  const [selected, setSelected] = useState('')
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(isoDate())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const pinRef = useRef('')

  useEffect(() => { void readOfflineVault().then(setEncrypted).catch((cause) => setError(codeError(cause))) }, [])

  async function unlock(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (!encrypted) throw new Error('Non è presente una cache offline su questo browser.')
      const data = await decryptOfflineVault<OfflineVaultData>(pin, encrypted)
      if (data.version !== 1 || !Array.isArray(data.groups) || !Array.isArray(data.queue)) throw new Error('La cache offline non è valida.')
      pinRef.current = pin
      setVault(data)
      setSelected(data.groups[0]?.id ?? '')
      setPin('')
    } catch (cause) {
      setError(codeError(cause))
    } finally {
      setBusy(false)
    }
  }

  async function addToQueue(event: FormEvent) {
    event.preventDefault()
    if (!vault) return
    const group = vault.groups.find((candidate) => candidate.id === selected)
    if (!group) { setError('Scegli un gruppo salvato offline.'); return }
    if (!group.myParticipant || !group.participants.some((person) => person.id === group.myParticipant)) {
      setError('Il tuo partecipante non è disponibile nella copia offline. Aggiorna i dati quando torni online.')
      return
    }
    if (!title.trim() || !amount.trim()) { setError('Inserisci descrizione e importo.'); return }
    const normalizedAmount = amount.trim().replace(',', '.')
    const exponent = currencyExponent(group.currency)
    const amountPattern = exponent === 0 ? /^\d{1,12}$/ : new RegExp(`^\\d{1,12}(?:\\.\\d{1,${exponent}})?$`)
    if (!amountPattern.test(normalizedAmount) || Number(normalizedAmount) <= 0) {
      setError(exponent===0?'Inserisci un importo positivo senza decimali.':`Inserisci un importo positivo con non più di ${exponent} decimali.`)
      return
    }
    const body: OfflineExpenseBody = {
      title: title.trim().slice(0, 200),
      description: '',
      date,
      category: 'Altro',
      currency: null,
      tags: [],
      remember_expressions: false,
      payers: {},
      items: [{
        title: title.trim().slice(0, 200),
        amount: normalizedAmount,
        mode: 'equal',
        shares: Object.fromEntries(group.participants.map((person) => [person.id, '1'])),
        payers: { [group.myParticipant]: '' },
      }],
      audience: null,
    }
    const next = { ...vault, queue: [...vault.queue, { idempotencyKey: crypto.randomUUID(), groupId: group.id, currency: group.currency, createdAt: new Date().toISOString(), body, status: 'pending' as const }] }
    setBusy(true)
    setError('')
    try {
      await persistVault(pinRef.current, next)
      setVault(next)
      setTitle('')
      setAmount('')
      setDate(isoDate())
      setNotice('Spesa aggiunta alla coda cifrata. Verrà verificata dal server solo dopo l’accesso online.')
    } catch (cause) {
      setError(codeError(cause))
    } finally {
      setBusy(false)
    }
  }

  async function forget() {
    if (!window.confirm('Eliminare definitivamente la cache offline e tutte le spese non inviate?')) return
    await deleteOfflineVault()
    pinRef.current = ''
    setVault(null)
    setEncrypted(null)
  }

  if (!vault) return <main className="offline-access" id="main-content">
    <section className="panel offline-access-card">
      <div className="round-icon">⌁</div><p className="eyebrow">SGANCIA OFFLINE</p>
      <h1>{encrypted ? 'Apri i tuoi dati cifrati' : 'Nessun dato offline preparato'}</h1>
      <p className="muted">{encrypted ? 'I dati restano su questo browser. Inserisci il codice offline separato; non coincide con la password del tuo account.' : 'Per usare Sgancia offline devi prima scegliere i gruppi nelle impostazioni, mentre sei connesso.'}</p>
      {encrypted && <form onSubmit={unlock}>
        <label>Codice offline<input type="password" autoComplete="current-password" minLength={12} value={pin} onChange={(event) => setPin(event.target.value)} required autoFocus/></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary full" disabled={busy}>{busy ? 'Apertura…' : 'Sblocca dati offline'}</button>
      </form>}
      {!encrypted && error && <p className="error" role="alert">{error}</p>}
      {online && <button type="button" className="secondary full" onClick={() => { location.href = '/' }}>Torna all’accesso online</button>}
      <p className="small muted">Offline sono disponibili soltanto i gruppi selezionati e le spese pubbliche. Nuove spese restano nella coda cifrata e non cambiano i saldi finché non vengono verificate online.</p>
    </section>
  </main>

  const group = vault.groups.find((candidate) => candidate.id === selected) ?? vault.groups[0]
  return <main className="offline-access" id="main-content">
    <header className="offline-access-header"><div><p className="eyebrow">SGANCIA OFFLINE</p><h1>Ciao, {vault.userName}</h1><p className="muted">Dati salvati il {new Date(vault.savedAt).toLocaleString(intlLocale())}</p></div><span className="offline-pill">Senza connessione</span></header>
    <p className="offline-warning" role="status">Copia locale cifrata. Permessi revocati mentre sei offline non possono aggiornare questa copia; evita dispositivi condivisi e riaggiorna quando torni online.</p>
    {vault.groups.length > 0 ? <>
      <section className="panel offline-data-panel"><label>Gruppo<select value={group?.id ?? ''} onChange={(event) => setSelected(event.target.value)}>{vault.groups.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.currency}</option>)}</select></label>
        <h2>Spese pubbliche salvate</h2>
        {group?.expenses.length ? group.expenses.map((expense) => <div className="expense-row" key={expense.id}><div><h3>{expense.title}</h3><p>{expense.date}{expense.category ? ` · ${expense.category}` : ''}</p></div><b>{money(expense.total, group.currency)}</b></div>) : <p className="muted">Non ci sono spese pubbliche nella copia salvata.</p>}
      </section>
      <section className="panel offline-data-panel"><h2>Aggiungi una spesa in coda</h2><p className="small muted">Solo spesa pubblica, divisione uguale tra i partecipanti salvati, importo nella valuta del gruppo. Niente allegati, conversioni o rimborsi offline.</p><form onSubmit={addToQueue}>
        <label>Gruppo<select value={selected} onChange={(event) => setSelected(event.target.value)}>{vault.groups.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Per cosa avete speso?<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} required/></label>
        <label>Importo ({group?.currency ?? 'EUR'})<input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder={currencyExponent(group?.currency??'EUR')===0?'12':currencyExponent(group?.currency??'EUR')===3?'12,500':'12,50'} required/></label>
        <label>Data<input type="date" value={date} onChange={(event) => setDate(event.target.value)} required/></label>
        {error && <p className="error" role="alert">{error}</p>}{notice && <p className="success" role="status">{notice}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Salvataggio…' : 'Salva solo nella coda offline'}</button>
      </form></section>
      <section className="panel offline-data-panel"><h2>Coda di sincronizzazione</h2>{vault.queue.length ? vault.queue.map((item) => <div className="session-row" key={item.idempotencyKey}><div><b>{item.body.title}</b><p>{item.body.date} · {item.status === 'conflict' ? item.error ?? 'Da verificare online' : 'Da inviare dopo l’accesso online'}</p></div></div>) : <p className="muted">Nessuna spesa in coda.</p>}
      </section>
    </> : <section className="panel offline-data-panel"><h2>Nessun gruppo nella cache</h2><p className="muted">Connettiti e prepara i dati offline dalle impostazioni.</p></section>}
    {online && <button type="button" className="secondary" onClick={() => { location.href = '/' }}>Torna all’accesso online</button>}
    <button type="button" className="text-btn danger" onClick={() => void forget()}>Dimentica dati offline</button>
  </main>
}
