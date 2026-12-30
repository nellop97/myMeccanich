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
