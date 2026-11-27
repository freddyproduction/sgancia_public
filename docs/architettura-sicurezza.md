# Architettura e confini di sicurezza

Sgancia usa frontend React compilato e API FastAPI nella stessa immagine/origine, PostgreSQL persistente e processi Compose separati per migrazioni, inizializzazione storage, email, automazioni, backup e Telegram. Il servizio Telegram parte con Compose e resta inattivo quando disabilitato. Unica porta applicativa predefinita 8088; DB non pubblicato. API e bot non ricevono il socket Docker.

## Identità e permessi

Il cancello globale è un filtro opzionale, distinto dall’account; è attivo inizialmente. Sessioni HttpOnly, CSRF sulle scritture, origini esatte, rate limit, verifica recente per azioni sensibili, MFA e passkey. I superadmin sono identificati da ID e attributi di autorità, con un riferimento protetto a un superadmin attivo. Admin globali, proprietari/admin/membri/visualizzatori di gruppo e pubblico della singola spesa sono livelli distinti: un ruolo amministrativo non amplia il pubblico di una spesa riservata.

I servizi verificano appartenenza e pubblico anche per allegati, export, storico, notifiche e bot. Risorse invisibili restituiscono errori senza contenuti privati. Un invito/claim non associa in base al nome; richiede la concessione corretta. Gli ospiti leggono soltanto dati pubblici autorizzati e sono disattivati globalmente inizialmente.

## Contabilità e concorrenza

Importi esatti in unità minime, quote bilanciate, ledger immutabile per revisione e proiezioni sulla revisione corrente. Idempotency-Key per scritture ripetibili, If-Match per modifiche concorrenti; lock di gruppo e transazioni per saldi/rimborsi. Gli ambiti riservati restano separati. Il debitore segnala, il ricevente conferma; un errore di rete non deve creare una seconda operazione economica.

## File, provider e cache

Immagini normalizzate, file limitati/validati, storage privato e download autorizzati. Payload e segreti sensibili cifrati con la chiave installazione; backup con chiave indipendente. Non è E2EE: il gestore di host e chiavi è nel confine di fiducia. Provider SMTP, quotazioni e Telegram sono esterni e configurati esplicitamente; non inviare dati reali per i test.

Il 26 novembre 2026 l’utente ha discusso di rendere ciechi host e database continuando a elaborare le spese, confrontando backend in ambiente hardware confidenziale e calcolo lato client. La funzione è stata rinviata al futuro; non è implementata e non è stata scelta un’architettura. Compose non crea da solo un TEE; un controllo Super Admin può mostrare lo stato solo con verifica/attestazione tecnica. Se il backend su host normale decifra, chi amministra la macchina può potenzialmente ispezionare i dati in uso. Il modello attuale non è E2EE.

Le risposte API hanno `no-store` e header di sicurezza. Il service worker del blocco 10 cache solo la shell HTML e le risorse statiche versionate; esclude `/api/` e `/health/` e pulisce le cache private PWA al cambio account/logout. Separatamente, la funzione offline opt-in salva nello storage IndexedDB scelto dall’utente un archivio cifrato AES-GCM, con chiave derivata da codice separato tramite PBKDF2; l’archivio include solo gruppi selezionati e spese con `secret === false`. Il server non riceve il codice. Le nuove spese sono pubbliche, semplici e restano cifrate in coda fino all’accesso online; la sincronizzazione ricontrolla gruppo e valuta e il POST torna a verificare autorizzazione e idempotenza. Rifiuti di autorizzazione, versione, valuta o validazione restano in conflitto finché l’utente non aggiorna il gruppo, rivede i partecipanti e conferma la ricreazione con una nuova chiave idempotente. Il logout non cancella intenzionalmente l’archivio offline; la cancellazione è esplicita. Una revoca non può cancellare una copia già scaricata se il browser resta offline; non è E2EE né protezione da un dispositivo compromesso mentre l’archivio è sbloccato. Build, test crittografici e prova browser sintetica superati; qualificazione su browser/dispositivi reali ancora aperta. I dati esportati dall’utente restano fuori dal controllo del server.

Telegram verifica ID e chat privata, codici/pulsanti monouso, pin delle versioni di sicurezza e consensi. Inbox/outbox cifrate, replay deduplicato, permessi ricontrollati prima dell’invio. Il restore revoca collegamenti e code e sospende automatismi; le chiavi originali devono essere conservate separatamente.

## Minacce e limiti residui

Proteggere da compromissione host/chiavi, phishing, configurazione proxy errata, file ostili, accessi simultanei, reinvio di richieste e fughe tra pubblici. I test coprono questi controlli applicativi, ma non equivalgono a penetration test indipendente o qualifica del proprio server. Dipendenze, configurazione reale, recupero e dispositivi vanno riesaminati a ogni release. Nessuna attestazione completa di sicurezza è implicita nel blocco 15.

## Aggiornamento ruoli globali

Le descrizioni storiche del fondatore permanente sono sostituite dalla [gestione aggiornata dei superadmin e dei permessi](ruoli-globali.md): più superadmin, revoca soltanto da parte di un altro, protezione dell’ultimo e account conservato. Solo i superadmin assegnano ruoli privilegiati negli inviti/approvazioni o modificano capacità degli admin.
