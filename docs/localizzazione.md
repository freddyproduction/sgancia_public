# Lingue e localizzazione

## Scelta approvata

Le lingue richieste sono italiano, inglese, spagnolo e francese. L’italiano resta la lingua iniziale. La preferenza va salvata sull’account e sincronizzata tra dispositivi; numeri, date e separatori seguono la lingua attiva. Le traduzioni devono essere incluse nell’app, senza inviare contenuti a servizi esterni.

## Stato del lavoro — aggiornato al 27 novembre 2026

La localizzazione è disponibile e pronta per l’attivazione dal pannello Super Admin dopo il completamento dei controlli di copertura e dei flussi browser descritti in questa guida. Sono disponibili italiano, inglese, spagnolo e francese, con italiano iniziale; la preferenza account usa la migrazione additiva `a001a762bd30_account_locale` e l’endpoint `/api/v1/auth/preferences`. Il pannello Super Admin governa `localization_enabled`, spento per default. Solo il superadmin può abilitarlo; la lingua è personale e si sincronizza tra dispositivi.

`npm run i18n:coverage` rileva 1.677/1.677 stringhe UI in EN/ES/FR; il controllo backend rileva 422/422 messaggi HTTPException, un template, 113/113 ValueError e 96/96 messaggi API/notifica/Telegram per ogni lingua. Guide EN/ES/FR allineate all’italiana (15 sezioni, 52 paragrafi). I cataloghi sono caricati a richiesta; il selettore precarica il catalogo prima di salvare la preferenza e non la aggiorna se il caricamento fallisce. Sono state corrette anche le etichette e descrizioni delle schede impostazioni, che erano passate come dati e non venivano tradotte né contate dal controllo automatico.

Verifiche: `npm test` 29/29; backend PostgreSQL Compose 373 passati; ciclo `alembic upgrade/check/downgrade` riuscito (2 warning di deprecazione esterni); `npm run i18n:coverage` senza stringhe mancanti; audit axe-core precedente su sei viste sintetiche, senza violazioni né overflow. Il runner `python3 scripts/run_localization_qa.py` ha avviato database effimero e servizi Docker Compose, quindi ha verificato dal browser il toggle Super Admin, i cambi IT→EN→ES→FR→IT, le schede e descrizioni impostazioni, home, gruppo/spese, guida, persistenza sul server e reload in tutte le lingue. Controllo mobile a 390 px senza overflow. Genera chiavi temporanee e account sintetico; rimuove soltanto il proprio progetto/volume QA. Build Docker riuscita: entrypoint 296,19 kB, gzip 92,83 kB, nessun chunk sopra 500 kB.

Limiti: la prova Compose copre i flussi indicati, ma non sostituisce la revisione visiva di ogni schermata in tutte le lingue, la prova manuale VoiceOver/Safari/iPhone né la qualifica su host di produzione. Il runner release generale avviato sullo stesso Docker ha completato diversi flussi e 30 letture finanziarie concorrenti in 223 ms, ma Chrome si è chiuso più avanti nella verifica logout/rete; non è una suite generale verde. Con `CI=1` Chromium Playwright non era installato. Questi esiti sono dettagliati in `docs/verifiche.md`. Nessun dato o database persistente dell’installazione è stato avviato o toccato.

## Regole di rilascio

- Ogni catalogo deve coprire tutte le stringhe utente, inclusi attributi accessibili, errori, stati dinamici, moduli, pagina pubblica, guide, metadati e notifiche.
- L’italiano è la fonte iniziale e il fallback; non sovrascrivere testo inserito dall’utente, nomi, descrizioni, importi o contenuti di spesa.
- Non tradurre codici, identificatori, valori API, formule, date ISO o dati finanziari; formattarli senza cambiarne il valore.
- Verificare equivalenza dei cataloghi, struttura/paragrafi delle guide, interfaccia tastiera/screen reader, preferenza persistente, fallback, aggiornamento PWA e API offline.
- `LOCALIZATION_CATALOG_READY` è attivo dopo i controlli di copertura e i flussi Compose documentati sopra. `localization_enabled` resta spento per default ed è modificabile solo dal Super Admin; l’API ricontrolla il ruolo.
- La preferenza lingua resta salvata quando il Super Admin disattiva la funzione; l’interfaccia mostra italiano e la scelta account non è modificabile finché il flag resta spento.

## Files principali

- `frontend/src/i18n.ts` e `frontend/src/locales/*.json`: selezione e cataloghi inclusi nell’app.
- `frontend/src/help-content*.json`: contenuto strutturato della guida.
- `frontend/scripts/i18n-coverage.mjs` e `frontend/scripts/i18n-backend-coverage.py`: controllo UI, guide, HTTPException letterali/dinamiche, ValueError letterali e messaggi API di risposta.
- `backend/app/runtime_policy.py`, `backend/app/auth.py`, `backend/app/schemas.py`: flag, profilo e aggiornamento preferenze.
- `backend/migrations/versions/a001a762bd30_account_locale.py`: locale account predefinita e vincolo.
