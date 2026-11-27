# PWA e aggiornamenti

Sgancia può essere installata dalla schermata Home o dal menu del browser. Usa il manifest e un service worker generato insieme al bundle: quando cambia il frontend, cambia anche la versione della cache e il browser propone l’aggiornamento prima di ricaricare.

## Installazione

L’installazione richiede un’origine sicura: HTTPS oppure localhost. Sul telefono apri Sgancia nell’indirizzo HTTPS configurato. Quando il browser supporta l’installazione diretta appare **Installa Sgancia**; su iPhone/iPad usa Safari → **Condividi** → **Aggiungi alla schermata Home**.

Su Mac apri il menu del browser e scegli **Installa app** o la voce equivalente. La PWA apre Sgancia in una finestra autonoma; account, cookie e passkey restano soggetti alle regole del browser e dell’origine.

## Aggiornamenti

Il service worker scarica il nuovo shell e i relativi asset prima di renderlo disponibile. Sgancia mostra **Aggiorna ora** quando la versione nuova è pronta; la scelta attiva il worker nuovo e ricarica la pagina. Puoi anche chiudere e riaprire l’app dopo un aggiornamento del server.

Non cancellare i dati del sito o la cache del browser durante una modifica server in corso. Se l’app non si aggiorna, usa il menu del browser per ricaricare la pagina e controlla la connessione all’origine HTTPS.

## Offline e privacy

Offline è disponibile la shell statica (pagina iniziale, manifest, icona e asset versionati). Nessuna risposta `/api/` o `/health/` viene salvata nel service worker. In aggiunta, da **Impostazioni → Il mio account → Dati offline su questo browser** puoi scegliere esplicitamente i gruppi da preparare: vengono conservati soltanto i dati pubblici delle spese e i relativi dati essenziali del gruppo. Le spese riservate e gli allegati restano esclusi.

La cache dei dati viene cifrata nel browser con AES-GCM e una chiave derivata tramite PBKDF2. Imposta un codice/frase offline di almeno 12 caratteri, diverso dalla password dell’account; non può essere recuperato. La chiave non viene inviata al server. Usa questa funzione solo su un dispositivo personale protetto: i dati aperti sono visibili sullo schermo, la memoria del browser può essere cancellata dal sistema e la revoca di un’autorizzazione non può raggiungere una copia già scaricata quando il dispositivo resta offline.

Senza rete puoi consultare i gruppi preparati e accodare una semplice spesa pubblica, in parti uguali, con un solo pagatore. Allegati, spese riservate, cambi valuta/conversioni, ricorrenze e rimborsi richiedono la connessione. La coda resta cifrata e non cambia i saldi finché non viene accettata dal server. Tornato online, accedi all’account e scegli **Sblocca e sincronizza**: il server ricontrolla i permessi, la valuta e la chiave di idempotenza. Le richieste non accettate restano nella coda per la revisione; cambi di permessi o partecipanti richiedono di risolvere il conflitto e confermare i nuovi importi. Elimina la cache da Impostazioni quando non vuoi più conservarla su quel browser.

Il logout elimina le cache private della PWA, ma non cancella l’archivio offline cifrato scelto dall’utente: per rimuoverlo usa **Dimentica tutti i dati offline di questo browser**. Una nuova versione elimina solo le vecchie cache del shell. Dati già esportati restano fuori dal controllo del server.

## Verifiche e limiti

Build, test crittografici, prova Playwright con API sintetiche e controlli automatici coprono il bundle, il service worker e il flusso offline dalla preparazione alla sincronizzazione idempotente. Per ripetere la prova browser, da `frontend/` avvia Vite Preview su `127.0.0.1:4173` in un terminale con `./node_modules/.bin/vite preview --host 127.0.0.1`; in un secondo terminale esegui `SGANCIA_OFFLINE_URL=http://127.0.0.1:4173 npm run test:offline`. Il test rifiuta qualsiasi host/porta diversi e usa solo account e API sintetici.

L’installazione, l’aggiornamento, la conservazione effettiva dei dati e la riapertura offline vanno ancora verificati su iOS/Safari, Android/Chrome e desktop reali: quote e politiche di archiviazione dipendono dal browser e dall’origine HTTPS del server.


## Controlli del superadmin

In Amministrazione e operatività → Politiche il superadmin può abilitare o disabilitare separatamente l’installazione PWA, l’archivio cifrato dei dati offline, i temi account, le icone per categoria, l’OCR locale e le valute ISO aggiuntive. L’archivio offline richiede anche PWA. La modifica si applica quando il dispositivo torna online e aggiorna la politica: se PWA viene disattivata, il browser non registra altri service worker e nasconde gli accessi offline; le copie cifrate e le cache già presenti non vengono cancellate automaticamente. Un dispositivo che resta offline non può ricevere una revoca immediata.
