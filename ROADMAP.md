# Sgancia — funzionalità e prossimi passi

Aggiornata: 4 novembre 2026 · **0.2.0-dev**. Le caselle completate indicano software consegnato, non prove eseguite su ogni server o dispositivo.

## Disponibile

- [x] Account, MFA, passkey, verifica email, ruoli globali e superadmin fondatore.
- [x] Gruppi, membri/virtuali, inviti con associazione esplicita, ruoli e archivio/cestino.
- [x] Spese composte, più pagatori, sei modalità di divisione, storico e contestazioni.
- [x] Riservate per pubblico, rivelazioni controllate, valute e conversione con anteprima. Le valute ISO aggiuntive (incluse unità a 0 e 3 decimali) sono opzionali e gestite dal superadmin; multilingua completa ancora da completare.
- [x] Saldi Smart per gruppo e riepiloghi fra gruppi, rimborsi con conferma del ricevente.
- [x] Allegati, modelli, ricorrenze, anticipi, filtri, statistiche, budget e simulazioni.
- [x] Import/export CSV e JSON, report PDF con controllo della visibilità.
- [x] Notifiche nell’app, email generiche facoltative e Telegram bidirezionale.
- [x] Politiche, audit, backup cifrati, prove di recupero e aggiornamento conservativo.
- [x] Guida integrata, informazioni, proposte e contatti configurabili.

## Presenti ma da configurare o abilitare

| Funzione | Condizione | Dove |
|---|---|---|
| Telegram | Disattivato inizialmente; token e attivazione | Admin globale → Telegram |
| Link ospiti | Disattivati inizialmente | Admin globale → Installazione/link ospiti |
| SMTP | Parametri del proprio server, prova invio reale | Admin globale → SMTP |
| Email notifiche | SMTP + email verificata + preferenze utente | Account e preferenze notifiche |
| Backup automatici/probe | Pianificazione e autorizzazione esplicita | Admin globale → Backup |
| Ricorrenze/rivelazioni | Configurazione dell’autore; sospese dopo restore | Strumenti del gruppo |
| Email sviluppatore, GitHub e donazioni | Valori reali da inserire nel codice; nessun link fittizio | `backend/app/project_info.py` |

## In programma e verifiche aperte

- [ ] Completare le prove PWA su iOS/Android/desktop. Installazione e aggiornamenti guidati sono implementati; PWA e dati offline sono attivabili separatamente dal superadmin; l’archivio offline opt-in e la coda cifrata delle sole spese pubbliche hanno superato i test automatici. Le API restano escluse dalla cache del service worker.
- [x] OCR locale opzionale per immagini ricevute, disattivato di default; PDF non supportati e conferma spesa sempre manuale (blocco 12).
- [ ] Completamenti grafici e prove accessibilità su Safari/iPhone e VoiceOver.
- [ ] Prove reali passkey Mac/iPhone, consegna SMTP, Telegram e webhook HTTPS.
- [x] Repository GitHub privato e pubblico separati, con pubblicazione sorgenti selezionati.
- [ ] Attestazione completa della CI remota e qualifica della prima release stabile.
- [ ] Qualifica server Linux reale: HTTPS/proxy, LAN, firewall, riavvio e recupero.
- [ ] Revisione indipendente di sicurezza e licenze prima della prima release stabile.

I requisiti non ancora consegnati restano nel perimetro; le attività interne sono tracciate nella TODO di sviluppo. Prima di una release aggiornare questo file e la guida, distinguendo implementazione, abilitazione e prove effettivamente eseguite.

## Nuove richieste di sviluppo

- [x] Backup completo portabile `.sgp` e ripristino iniziale senza nuovo admin; chiavi ricifrate sul nuovo server e configurazione host separata. [Guida](docs/backup-portabile.md).
- [x] Backup del singolo gruppo completo, compresi i contenuti riservati; ripristino in copia congelata con destinatari conservati e altri partecipanti virtuali, senza conflitti con l’originale. [Limiti](docs/backup-portabile.md).
- [x] Backup portabili di installazione e gruppi, ripristino iniziale senza nuovo admin, nomi/limiti e sottocartelle automatiche; percorsi host tramite Compose. [Guida](docs/backup-portabile.md).
- [ ] Rafforzamento della sicurezza con simulazioni di attacco su ambienti isolati, revisione accessi e dipendenze, recupero e documentazione dei limiti. Nessuna promessa di eliminare ogni vulnerabilità.
- [ ] **Futura, rinviata dall’utente il 26 novembre 2026:** rendere ciechi host e database mantenendo l’elaborazione delle spese. Valutare backend in ambiente hardware confidenziale (se hardware e catena di attestazione sono compatibili) oppure cifratura/elaborazione lato client. Compose e Super Admin non sostituiscono i requisiti hardware e l’attestazione; una cifratura solo a riposo non protegge l’host dal backend in esecuzione. Modello, compatibilità con calcoli, bot, OCR, report, ricerca e backup da progettare prima di riprendere. **Non disponibile oggi: la privacy attuale è applicativa.**
- [ ] Accesso e registrazione Google e GitHub aggiuntivi, mantenendo account Sgancia, password/MFA/passkey, gate e policy invito/approvazione. Collegamenti espliciti senza fusione automatica per email; configurazione provider globale e test anti-replay.
- [x] Più superadmin, ruolo negli inviti/approvazioni e permessi configurabili degli admin globali. Revoca del ruolo tra superadmin senza cancellare account e con protezione dell’ultimo: [guida](docs/ruoli-globali.md).

Queste voci provengono dalla TODO del titolare e rimangono pianificate finché implementazione e prove non sono completate. Dettagli: [sviluppi futuri](docs/sviluppi-futuri.md).

- [x] Amici: richieste, link personali revocabili e aggiunta nei gruppi. [Guida](docs/amici.md).
