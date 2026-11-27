const DB_NAME = 'sgancia-offline-vault'
const DB_VERSION = 1
const STORE_NAME = 'vault'
const RECORD_KEY = 'active'
const KDF_ITERATIONS = 310_000
const AAD = new TextEncoder().encode('sgancia-offline-v1')

export type EncryptedOfflineVault = {
  version: 1
  salt: string
  iv: string
  ciphertext: string
  updatedAt: string
}

export function validOfflinePin(pin: string) {
  return pin.length >= 12
}

function encodeBase64(bytes: Uint8Array) {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return btoa(binary)
}

function decodeBase64(value: string) {
  const binary = atob(value)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

function copyToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return copy.buffer
}

async function deriveKey(pin: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: copyToArrayBuffer(salt), iterations: KDF_ITERATIONS },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptOfflineVault(pin: string, value: unknown): Promise<EncryptedOfflineVault> {
  if (!validOfflinePin(pin)) throw new Error('Il codice offline deve contenere almeno 12 caratteri.')
  if (!globalThis.crypto?.subtle) throw new Error('La cifratura offline richiede un’origine HTTPS o localhost.')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(pin, salt)
  const plaintext = new TextEncoder().encode(JSON.stringify(value))
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, key, plaintext)
  return {
    version: 1,
    salt: encodeBase64(salt),
    iv: encodeBase64(iv),
    ciphertext: encodeBase64(new Uint8Array(ciphertext)),
    updatedAt: new Date().toISOString(),
  }
}

export async function decryptOfflineVault<T>(pin: string, vault: EncryptedOfflineVault): Promise<T> {
  if (vault.version !== 1) throw new Error('Questa cache offline usa una versione non supportata.')
  if (!globalThis.crypto?.subtle) throw new Error('La cifratura offline richiede un’origine HTTPS o localhost.')
  const key = await deriveKey(pin, decodeBase64(vault.salt))
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: decodeBase64(vault.iv), additionalData: AAD },
    key,
    decodeBase64(vault.ciphertext),
  )
  return JSON.parse(new TextDecoder().decode(plaintext)) as T
}

function openDatabase() {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('Questo browser non supporta la cache offline.'))
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Impossibile aprire la cache offline.'))
    request.onblocked = () => reject(new Error('Chiudi le altre schede di Sgancia e riprova.'))
  })
}

export async function readOfflineVault() {
  const db = await openDatabase()
  try {
    return await new Promise<EncryptedOfflineVault | null>((resolve, reject) => {
      const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(RECORD_KEY)
      request.onsuccess = () => resolve((request.result as EncryptedOfflineVault | undefined) ?? null)
      request.onerror = () => reject(request.error ?? new Error('Impossibile leggere la cache offline.'))
    })
  } finally {
    db.close()
  }
}

export async function writeOfflineVault(vault: EncryptedOfflineVault) {
  const db = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite')
      transaction.objectStore(STORE_NAME).put(vault, RECORD_KEY)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Impossibile salvare la cache offline.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('Salvataggio della cache offline annullato.'))
    })
  } finally {
    db.close()
  }
}

export async function deleteOfflineVault() {
  if (typeof indexedDB === 'undefined') return
  const db = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite')
      transaction.objectStore(STORE_NAME).delete(RECORD_KEY)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Impossibile eliminare la cache offline.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('Eliminazione della cache offline annullata.'))
    })
  } finally {
    db.close()
  }
}
