# Gestione Git del progetto

Il progetto usa una cronologia di sviluppo completa e una copia pubblica filtrata con cronologia separata. La pubblicazione contiene sorgenti, documentazione destinata agli utenti, licenza e workflow; non include credenziali, database, allegati, backup, file locali o registri interni di sviluppo.

## Flusso di lavoro

1. Creare un branch `feature/nome-attivita` dal branch di sviluppo.
2. Eseguire le verifiche pertinenti e controllare i file inclusi nel commit.
3. Integrare i cambiamenti verificati secondo il flusso del progetto.
4. Preparare e revisionare la copia filtrata prima di aggiornare il branch `main` pubblico.
5. Usare commit normali e push fast-forward; non riscrivere la cronologia pubblicata.

Non versionare `.env`, dati PostgreSQL, allegati, backup, credenziali, certificati, dipendenze o build. Git non sostituisce un backup cifrato e verificato. Non fare reset distruttivi o downgrade su dati in uso.

Per le verifiche di release e i limiti noti consultare [Qualifica e prima pubblicazione](rilascio.md) e [Changelog](../CHANGELOG.md).
