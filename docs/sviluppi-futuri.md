# Sviluppi futuri richiesti

La roadmap è un elenco di lavoro, non una promessa di date o di funzionalità già disponibili.

## Backup

Il bundle cifrato database/allegati e il ripristino sono già implementati. Restano richiesti il trasferimento completo dell’installazione (definendo copie protette di configurazione e chiavi), la selezione dei singoli gruppi e la personalizzazione di destinazioni, nomi e contenuti. Prima del rilascio servono anteprima del ripristino, conflitti, autorizzazioni, quote e prove isolate di recupero. I backup e le chiavi non entrano nei repository Git.

## Sicurezza e cifratura

Pianificare revisioni e simulazioni di attacco soltanto su ambienti autorizzati e dati sintetici. Documentare rischi, risultati, correzioni e limiti: nessun sistema è dichiarato privo di tutte le vulnerabilità.

### Elaborazione confidenziale / E2EE — rinviata al futuro

Il 26 novembre 2026 l’utente ha discusso il requisito di rendere ciechi host e database mantenendo l’elaborazione delle spese. Sono state considerate due strade: eseguire il backend in una VM/ambiente hardware confidenziale (solo su hardware, firmware, kernel e attestation compatibili) oppure cifrare ed elaborare sul client, riprogettando le funzioni server. L’utente ha scelto di rinviare questa funzione e continuare gli altri sviluppi.

Docker Compose può orchestrare un deployment già predisposto, ma non fornisce la protezione hardware. Il pannello Super Admin potrà mostrare e governare lo stato solo dopo verifica tecnica e attestazione, senza fallback silenzioso. La cifratura a riposo protegge storage/backup ma non l’host mentre un backend ordinario elabora i dati. Oggi la privacy resta applicativa, non E2EE.

Prima di riprendere questa funzione: verificare la compatibilità hardware e del software di sistema, definire modello di chiavi/recupero, dispositivi, membri/revoche e metadati; decidere l’impatto su saldi, ricerca, report, OCR, Telegram, notifiche e backup.

## Google e GitHub

Metodi aggiuntivi e facoltativi. Gli account normali Sgancia rimangono con password, MFA e passkey. Configurazione globale dei provider con segreti cifrati; gate e modalità libere/approvazione/invito/disabilitate restano rispettati. Gli utenti esistenti collegano esplicitamente il provider con verifica recente; niente fusione automatica basata sulla sola email. Gestire email private/mancanti, impostazione sicura di una password locale e rimozione dell’ultimo metodo. Definire come applicare la MFA Sgancia agli accessi federati. Proteggere callback, state/nonce/PKCE, token e revoche; provare sospensioni, inviti, approvazioni e indisponibilità provider. Ordine proposto: struttura comune, Google, GitHub, prove e guide.

### Proposta tecnica da confermare nel progetto

- Usare Authorization Code con PKCE `S256`, `state` casuale monouso legato alla sessione e scadenza breve; per OpenID Connect aggiungere `nonce` monouso. Registrare callback distinti e precisi per provider, senza redirect arbitrari. Questa è la mitigazione raccomandata dall’attuale OAuth Security BCP ([RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html)).
- Google: trattare l’identità come coppia issuer/`sub`, verificare firma e claim `iss`, `aud`, `exp` e `nonce`; non usare l’email come identificatore stabile. L’email verificata può servire solo alle regole di registrazione/invito. [Documentazione Google OIDC](https://developers.google.com/identity/openid-connect/openid-connect).
- GitHub: usare l’ID numerico dell’account restituito dall’API autenticata, non username o email come chiave; chiedere solo gli scope minimi `read:user` e `user:email` per ottenere l’identità e un indirizzo verificato, senza permessi repository. Se manca un indirizzo verificato, il provider non può corrispondere automaticamente un invito email; chiedere un indirizzo locale e completare la verifica SMTP prevista da Sgancia. [OAuth web flow](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps) e [API email](https://docs.github.com/en/rest/users/emails).
- Memorizzare un collegamento univoco provider/subject, senza unire account omonimi. Non conservare access token se Sgancia non deve usare le API provider dopo il login. Conservare i client secret solo cifrati con il meccanismo già usato per i segreti applicativi.
- MFA Sgancia resta richiesta dopo la risposta del provider per gli account che l’hanno attivata; la MFA eseguita dal provider non sostituisce il fattore locale. Non scollegare l’ultimo metodo di accesso utilizzabile. I nuovi account seguono gate e modalità di registrazione esistenti.

Questi punti sono una proposta basata sui protocolli ufficiali, non una dichiarazione di implementazione né una decisione architetturale approvata. Il blocco 21 resta aperto fino a implementazione, test dei casi limite, configurazione delle callback HTTPS e prova con account provider dedicati.

## Ruoli globali avanzati — ora disponibili

Consegnati dopo la richiesta: più superadmin, ruoli negli inviti e approvazioni e permessi granulari degli admin globali. Revoca del ruolo senza cancellare account; ultimo superadmin protetto. Non è più una voce futura: [guida aggiornata](ruoli-globali.md).
