# Test locali delle regole Firestore

Suite isolata dall'app Expo: nessuna modifica alle dipendenze o agli script di produzione.

## Esecuzione

Prerequisiti: Node.js 22, npm, Java 21. Dal root del repository:

```bash
cd tests/firestore-rules
npm ci
npm test
```

Il comando usa solo l'emulatore Firestore su `127.0.0.1:8089` con il progetto sintetico
`demo-mymechanic-rules`. Al primo avvio, Firebase CLI può scaricare l'emulatore.
La configurazione iniziale (`bootstrap.rules`) nega tutti gli accessi; la suite
carica poi le vere regole contenute nel repository, `scripts/firebase.rules`,
tramite `@firebase/rules-unit-testing`. Ogni test ricrea i dati sintetici.

Non servono account Firebase, credenziali, chiavi o documenti reali. Non
eseguire i test contro un progetto Firebase reale. Il comando interno
`npm run test:rules` si rifiuta di partire senza un emulatore esplicitamente
configurato su loopback.

## Audit B1 delle query e degli accessi

Dal root del repository, dopo `npm ci --prefix tests/firestore-rules`:

```bash
npm run audit:b1 --prefix tests/firestore-rules
```

Il comando avvia soltanto l'emulatore Firestore su loopback e stampa un report JSON
di 39 letture/query con fixture sintetiche: proprietario A, proprietario B,
meccanico e guest. I casi funzionali essenziali e i rifiuti guest/estraneo sono
verificati; gli accessi ampi sono **osservazioni**, non permessi da preservare.
Le 20 query funzionali/negative aggiunte dopo il primo audit verificano
esplicitamente `allowed`/`permission-denied`; un risultato inatteso fa fallire
il comando. Le letture attese come consentite devono anche restituire almeno
una fixture, così una query autorizzata ma vuota non è classificata come
funzionante. Le fixture fattura usano `issueDate` nel formato `YYYY-MM-DD` e le
spese usano `amount` in euro, come i writer attuali.
Per `users` il report indica solo `privateFieldExposed` come booleano, senza
stampare il valore sintetico. Errori diversi da `permission-denied` interrompono
l'audit e non vengono classificati come accessi negati.

Al checkpoint B1 del 2 gennaio 2027 l'audit ha osservato:

- Il meccanico legge `users/{uid}` di un altro utente; utenti autenticati possono
  elencare profili completi con `limit(20)` e leggere veicoli altrui. Sono rischi
  per B2, non prove di privacy.
- Le query di `UserSearchModal` con limite 20 funzionano; la ricerca email esatta
  senza limite usata da `ProfileService` e `QuickAddCustomerModal` è negata dalle
  regole attuali.
- Le query prenotazioni dei partecipanti e la ricerca officine usate dai servizi
  funzionano, anche con filtro per stato. L'altro proprietario e il guest non
  leggono le prenotazioni.
- Le query rappresentative di manutenzioni, promemoria e spese del proprietario
  funzionano; altro proprietario e guest sono negati sulle fixture provate.
- Le query fatture per `workshopId`/intervallo date del meccanico e per
  `customerId` del cliente funzionano. Inventario e movimenti sono leggibili
  dall'officina, mentre il proprietario/guest provati sono negati.
- `QuoteService.getWorkshopQuotes` filtra solo `workshopId`: la regola quote
  richiede invece `userId` o `mechanicId`, quindi la query officina è negata.
  La query preventivi per `userId` funziona per il proprietario.
- `invoice_templates` è negata anche al meccanico, poiché manca una regola
  esplicita per la collezione.

L'emulatore non dimostra l'esistenza degli indici nel progetto distribuito, né
copre tutte le varianti di filtri, dataset grandi, Storage o dati legacy. Il
report non usa account, targhe o documenti reali.

## Copertura di questa prima suite

La suite verifica l'aggiornamento del documento veicolo durante un trasferimento
pendente:

- completamento del destinatario, con o senza cancellazione dei dati selezionati;
- annullamento da parte di proprietario o destinatario;
- modifica ordinaria del proprietario;
- rifiuto degli utenti estranei, anonimi e privi di email;
- rifiuto di cambio proprietà verso terzi, di modifiche tecniche e di reset arbitrari;
- rifiuto di completamento se il veicolo non è in trasferimento o manca il destinatario.

La lettura dei veicoli è deliberatamente invariata in questa patch, per non
interrompere la ricerca per targa. Un test di regressione documenta il
comportamento attuale; non costituisce una garanzia di privacy.

La suite include inoltre i controlli di integrità delle manutenzioni:

- creazione e modifica dei record manuali, mantenendo i riferimenti informativi
  dell'officina e la gestione della visibilità;
- creazione del record attestato durante la transazione di chiusura di una
  prenotazione confermata o in corso, e coerenza dei riferimenti;
- regressioni sulle scritture di conferma, chiusura con movimento di magazzino
  e aggiornamento dello storico durante un trasferimento, con e senza
  oscuramento dei costi.

La suite delle prenotazioni comprende:

- creazione di una richiesta iniziale con veicolo attivo, non in trasferimento,
  del cliente e riferimenti all'officina e al relativo meccanico;
- letture dei partecipanti e stabilità dei riferimenti identificativi;
- decisioni del cliente, proposte, conferma con intervento collegato, annullamento,
  chiusura dell'officina e ritiro;
- invio di messaggi attribuiti all'attore, lettura e notifiche compatibili.

Per i nuovi documenti il riferimento proprietario del veicolo è prioritario
rispetto all'alias legacy. Il fallback all'alias vale solo in assenza di
un ownerId non vuoto. Le prenotazioni su veicoli in trasferimento o inattivi
sono rifiutate. I record storici che identificano il proprietario per email
richiedono una migrazione al modello UID.

I test riproducono le forme dei dati e l'ordine delle operazioni dei servizi
dell'app nell'emulatore, senza eseguirne direttamente il codice React Native.


## Limiti

Questo è un primo guardrail delle regole, non una riscrittura sicura dell'intero
trasferimento. I client esistenti verificano ancora il PIN, la scadenza e il
numero dei tentativi sul dispositivo; il destinatario è identificato dall'email
che il flusso attuale salva in `transferToEmail` e poi in `ownerId`.
Un successivo intervento deve verificare tutto sul server, legare l'autorizzazione
a un trasferimento accettato e identificare il destinatario mediante UID, con
migrazione/coerenza dei record associati e revoca delle autorizzazioni precedenti.

Non sono testati il flusso completo di trasferimento, Storage, il vecchio flusso
`carTransferRequests`, l'effettivo deployment delle regole e i dati in produzione.

La protezione delle attestazioni è incrementale: le regole di autenticazione
dei ruoli e delle prenotazioni restano quelle esistenti, come le letture e
le cancellazioni durante il trasferimento. La suite non certifica l'intero
flusso applicativo né i dati storici già presenti. Nel seguito sono necessari
il rafforzamento lato server dei ruoli e delle operazioni di prenotazione,
e la verifica delle transazioni con molteplici movimenti di magazzino.
L'identità dei veicoli trasferiti col vecchio modello basato su email richiede
una migrazione prima di poter attestare il flusso completo.

La protezione delle prenotazioni rimane incrementale. Non costituisce una
macchina a stati completa né un'autorizzazione server dell'intero processo.
Non migra ruoli e riferimenti storici, non modifica la cancellazione delle
prenotazioni o le regole delle altre collezioni. La gestione dei ruoli,
l'integrità fine di proposte e messaggi (attuale modello ad array) e la
coerenza con preventivi e interventi richiedono ulteriori interventi.
