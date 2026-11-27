# Changelog

## Aggiornamenti novembre 2026

- Localizzazione italiano/inglese/spagnolo/francese disponibile dal pannello Super Admin (spenta per default), con preferenza account sincronizzata, guide tradotte, cataloghi caricati a richiesta e verifica Compose browser su impostazioni, home, gruppo/spese e guida per tutte le lingue. La scelta si salva solo dopo il caricamento del catalogo; un errore non modifica la preferenza.

- OCR locale facoltativo per ricevute JPG/PNG/WebP, controllato dal superadmin, con suggerimenti correggibili e salvataggio solo dopo conferma manuale. Interruttori superadmin per PWA, archivio offline cifrato, temi account, icone categoria, OCR e valute ISO aggiuntive.

- Temi account Chiaro, Scuro, Sabbia e Bosco; palette salvate e sincronizzate tra dispositivi.
- Icone per categoria condivise nel gruppo, con simboli predefiniti e scelta personalizzabile dall’editor spese.
- PWA installabile con aggiornamenti guidati e shell statica offline; nessun dato API salvato nel service worker. Consultazione opt-in cifrata su gruppi/spese pubbliche selezionati, coda offline delle spese semplici e revisione conflitti online.
- Valute ISO principali aggiuntive con precisione 0/3 decimali, conversioni fra scale diverse e attivazione off di default dal superadmin.
- Percorsi persistenti Compose configurabili da `.env`.

- Amici con richieste, link personali revocabili e inserimento nei gruppi.
- Backup portabili cifrati di installazione e gruppi, recupero iniziale senza nuovo admin e parametri configurabili.
- Copie dei gruppi con storico completo e destinatari privati conservati; automatismi sospesi al recupero.

## 0.2.0-dev — 4 novembre 2026

- Più superadmin, permessi granulari per admin globali e ruolo negli inviti/approvazioni, con prove aggiuntive e protezione dell’ultimo superadmin.

- Chiave installazione ricordata anche dopo logout, con durata separata dalla sessione utente e unità personalizzabili dal pannello globale.

- Gestione inviti globali con stati, durata, rinnovo, rigenerazione e revoca; coda di approvazione/rifiuto account con controllo conflitti.

- Telegram bidirezionale con collegamento verificato, consensi, wizard, foto, saldi e rimborsi; attivazione interamente dal pannello globale.
- Pannello operativo, backup pianificabili con prove di recupero e aggiornamento conservativo.
- Notifiche personalizzabili, inviti con anteprima e associazione delle persone esistenti.
- Guida integrata e versione Markdown dalla stessa fonte; firma PjChaosEOW, contatti e donazioni configurabili.
- Roadmap pubblica, checklist di qualifica e preparazione di una copia Git pubblicabile separata dall’installazione.

Versione di sviluppo: nessuna dichiarazione di release stabile, qualifica server reale o pubblicazione remota.

## 0.1.0-dev

Primo nucleo versionato: account e sicurezza, gruppi, spese/ledger revisionato, ambiti riservati, saldi, rimborsi, allegati, valute, modelli, ricorrenze, statistiche, import/export e backup cifrato. Lo storico Git comincia dal primo checkpoint disponibile, senza ricostruzioni retroattive.
