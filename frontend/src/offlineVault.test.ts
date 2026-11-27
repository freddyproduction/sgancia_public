import { describe, expect, it } from 'vitest'
import { decryptOfflineVault, encryptOfflineVault, validOfflinePin } from './offlineVault'

describe('cache offline cifrata', () => {
  it('richiede un codice di sblocco di almeno 12 caratteri', () => {
    expect(validOfflinePin('brevi')).toBe(false)
    expect(validOfflinePin('codice-offline-12')).toBe(true)
  })

  it('cifra i dati e li recupera solo con il codice corretto', async () => {
    const value = { name: 'Gruppo sintetico', expenses: [{ title: 'Test', total: 1250 }] }
    const vault = await encryptOfflineVault('codice-offline-12', value)

    expect(vault.ciphertext).not.toContain('Gruppo sintetico')
    await expect(decryptOfflineVault('codice-offline-12', vault)).resolves.toEqual(value)
    await expect(decryptOfflineVault('codice-offline-XX', vault)).rejects.toThrow()
  })

  it('usa un IV diverso a ogni salvataggio', async () => {
    const first = await encryptOfflineVault('codice-offline-12', { value: 1 })
    const second = await encryptOfflineVault('codice-offline-12', { value: 1 })
    expect(second.iv).not.toBe(first.iv)
    expect(second.salt).not.toBe(first.salt)
  })
})
