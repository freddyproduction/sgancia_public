import { useEffect, useRef, useState } from 'react'
import { api,FEATURES_CHANGED,rememberFeatures,cachedFeatures,type FeatureFlags } from './api'

type InstallChoice = { outcome: 'accepted' | 'dismissed'; platform: string }
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<InstallChoice>
}

export async function clearPrivatePwaCaches() {
  if (typeof caches === 'undefined') return
  const names = await caches.keys()
  await Promise.all(
    names
      .filter((name) => name.startsWith('sgancia-private-'))
      .map((name) => caches.delete(name)),
  )
  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.getRegistration('/')
    registration?.active?.postMessage({ type: 'CLEAR_PRIVATE_CACHES' })
  }
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && Boolean(navigator.standalone))
}

export function PwaManager() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null)
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null)
  const reloadAfterUpdate = useRef(false)
  const [updateReady, setUpdateReady] = useState(false)
  const [offline, setOffline] = useState(!navigator.onLine)
  const [standalone, setStandalone] = useState(isStandalone)
  const [showInstallHelp, setShowInstallHelp] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [features, setFeatures] = useState<FeatureFlags | null>(()=>cachedFeatures())
  const pwaEnabled=features?.pwa_enabled!==false

  useEffect(()=>{const refresh=()=>{void api<FeatureFlags>('/auth/features').then(value=>{rememberFeatures(value);setFeatures(value)}).catch(()=>{})};refresh();window.addEventListener(FEATURES_CHANGED,refresh);return()=>window.removeEventListener(FEATURES_CHANGED,refresh)},[])

  useEffect(() => {
    const onOnline = () => setOffline(false)
    const onOffline = () => setOffline(true)
    const onInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallEvent(event as InstallPromptEvent)
    }
    const onInstalled = () => {
      setStandalone(true)
      setInstallEvent(null)
      setShowInstallHelp(false)
    }

    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    window.addEventListener('beforeinstallprompt', onInstallPrompt)
    window.addEventListener('appinstalled', onInstalled)

    let updateTimer = 0

    const onControllerChange = () => {
      if (reloadAfterUpdate.current) window.location.reload()
    }
    const onFocus = () => {
      if (document.visibilityState === 'visible') void registrationRef.current?.update()
    }

    if ('serviceWorker' in navigator && !pwaEnabled) {
      void navigator.serviceWorker.getRegistration('/').then(registration=>registration?.unregister())
      registrationRef.current=null
    }
    if (pwaEnabled && import.meta.env.PROD && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
      void navigator.serviceWorker.register('/service-worker.js', {
        scope: '/',
        updateViaCache: 'none',
      }).then((registered) => {
        registrationRef.current = registered
        if (registered.waiting) setUpdateReady(true)

        registered.addEventListener('updatefound', () => {
          const installing = registered.installing
          installing?.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              setUpdateReady(true)
            }
          })
        })

        updateTimer = window.setInterval(() => void registered.update(), 60 * 60 * 1000)
      }).catch(() => {
        // The application remains usable online when service workers are unavailable.
      })
      window.addEventListener('focus', onFocus)
      document.addEventListener('visibilitychange', onFocus)
    }

    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('beforeinstallprompt', onInstallPrompt)
      window.removeEventListener('appinstalled', onInstalled)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
      navigator.serviceWorker?.removeEventListener('controllerchange', onControllerChange)
      window.clearInterval(updateTimer)
      registrationRef.current = null
    }
  }, [pwaEnabled])

  async function install() {
    if (!installEvent) {
      setShowInstallHelp(true)
      return
    }
    await installEvent.prompt()
    const choice = await installEvent.userChoice
    if (choice.outcome === 'accepted') {
      setInstallEvent(null)
      setStandalone(true)
    }
  }

  function activateUpdate() {
    void navigator.serviceWorker?.getRegistration('/').then((registration) => {
      const waiting = registration?.waiting
      if (!waiting) {
        setUpdateReady(false)
        return
      }
      reloadAfterUpdate.current = Boolean(navigator.serviceWorker.controller)
      waiting.postMessage({ type: 'ACTIVATE_UPDATE' })
      setUpdateReady(false)
    })
  }

  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent)
  const canInstall = !standalone && (Boolean(installEvent) || ios || /Macintosh/i.test(navigator.userAgent))
  const visible = pwaEnabled && !dismissed && (updateReady || offline || canInstall)

  if (!visible) return null

  return (
    <aside className="pwa-notice" aria-label="App Sgancia" aria-live="polite">
      {updateReady && (
        <div className="pwa-notice-row">
          <p>È disponibile un aggiornamento di Sgancia.</p>
          <button type="button" className="primary" onClick={activateUpdate}>Aggiorna ora</button>
        </div>
      )}
      {offline && (
        <div className="pwa-notice-row">
          <p>{features?.offline_data_enabled===false?'Connessione assente. I dati offline sono disattivati per questa installazione.':'Connessione assente. Puoi consultare i gruppi preparati e accodare una spesa semplice.'}</p>
          {features?.offline_data_enabled!==false&&<button type="button" className="secondary" onClick={() => { window.location.href = '/' }}>Apri dati offline</button>}
        </div>
      )}
      {canInstall && (
        <div className="pwa-notice-row">
          <p>Installa Sgancia per aprirla dalla schermata Home.</p>
          <button type="button" className="secondary" onClick={() => void install()}>Installa Sgancia</button>
        </div>
      )}
      {showInstallHelp && (
        <p className="pwa-install-help">
          {ios
            ? 'In Safari, tocca Condividi e scegli “Aggiungi alla schermata Home”.'
            : 'Apri il menu del browser e scegli “Installa app” o “Aggiungi alla schermata Home”.'}
        </p>
      )}
      <button type="button" className="pwa-notice-close" aria-label="Chiudi avviso" onClick={() => setDismissed(true)}>×</button>
    </aside>
  )
}
