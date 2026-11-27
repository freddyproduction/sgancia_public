# Valute e unità minime ISO

Sgancia conserva gli importi come interi nell’unità minima della valuta, senza numeri floating point. Le valute già presenti (20 codici) mantengono la scala storica a due decimali; i valori e le revisioni esistenti non vengono convertiti né rinumerati.

## Catalogo aggiuntivo

Il superadmin può abilitare `extended_currencies_enabled` in **Amministrazione e operatività → Politiche**. È disattivato per impostazione iniziale. I codici aggiuntivi sono AED, BHD, CNY, IDR, INR, JOD, JPY, KRW, KWD, SAR, THB, TWD e VND. JPY, KRW e VND usano 0 cifre decimali; BHD, JOD e KWD ne usano 3; gli altri codici aggiunti usano 2.

Prima di attivare il catalogo, aggiornare i client web/PWA all’ultima versione: i payload API finanziari mantengono interi ma cambiano unità minima per i nuovi codici. Il superadmin può spegnere il catalogo in seguito; i gruppi che usano già una valuta aggiuntiva continuano a poter registrare importi, rimborsi e calcoli in quella valuta. La funzione spenta non rende selezionabili i codici aggiuntivi per nuovi gruppi, cambi di valuta o nuove conversioni.

## Conversioni e arrotondamento

Le conversioni trasformano prima le unità minime d’origine in importo principale e poi applicano la scala ISO della valuta di destinazione; l’arrotondamento usa `ROUND_HALF_UP` all’unità minima di destinazione. Quote, pagatori e saldi vengono riallocati in modo deterministico e riconciliato. Il cambio principale di gruppo resta un’operazione esplicita con anteprima, conferma e cronologia.

Le quotazioni automatiche usano il provider di riferimento già configurato; se la coppia o la valuta non è fornita, il servizio restituisce indisponibilità e resta utilizzabile il tasso manuale. Un tasso manuale deve essere controllato prima della conferma. Sgancia non trasferisce denaro né garantisce il cambio applicato da banche o circuiti.

## Riferimenti

SIX è l’agenzia ufficiale di manutenzione ISO 4217 e pubblica gli elenchi correnti con i codici e le unità minime: [standard e liste valute ISO 4217](https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html).
