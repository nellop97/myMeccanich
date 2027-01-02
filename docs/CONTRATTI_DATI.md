# B1 — inventario dei dati e dei permessi

**Stato:** inventario aggiornato il 2 gennaio 2027 con prove locali su emulatori. Non è una validazione delle regole in produzione. Fonti: `scripts/firebase.rules`, `storage.demo.rules`, `src/types/database.types.ts`, servizi, hook e store. Usare solo fixture sintetiche.

Approfondimenti B1: [DTO proposti](CONTRATTI_DTO.md), [query, indici e matrice accessi](QUERY_E_INDICI.md), audit riproducibile in `tests/firestore-rules/data-contract-audit.mjs` (comando e limiti nel README della suite). I DTO sono proposte per B2–B6, non schemi già applicati ai documenti.

## Mappa delle collezioni

```mermaid
flowchart LR
  U[users/uid] --> V[vehicles/id]
  V --> M[maintenance_records/id]
  V --> E[expenses/id]
  V --> F[fuel_records/id]
  V --> D[documents/id]
  V --> B[booking_requests/id]
  W[workshops/id] --> B
  B --> Q[quotes/id]
  B --> WC[workshopCars/id]
  WC --> M
  W --> I[invoices/id]
  W --> C[customers/id]
  W --> S[inventory_items/id]
  S --> IM[inventory_movements/id]
```

Le frecce sono riferimenti logici tramite campi ID, non vincoli imposti da Firestore. `users/{uid}/reminders` è una sottocollezione separata da `reminders`. `workshop_cars` e `workshopCars` sono due collezioni distinte. Altre collezioni con regole: `appointments`, `reviews`, `vehicle_photos`, `deadlines`, `activities`, `notifications`, `vehicle_transfers`, `carTransferRequests`, `transferLogs`, `vehicle_history_access`, `vehicle_view_requests`, `vehicle_view_logs`, `access_logs`, `workshop_settings`, `trusted_workshops`, `user_notifications`, `ai_usage`. `invoice_templates` ha caller in `src/store/invoicingStore.ts` ma nessun blocco `match` nelle regole: le operazioni client sono negate per default.

## Contratti e alias da consolidare

| Concetto | Forma di riferimento | Alias o conflitto osservato | Decisione proposta per B2–B6 |
|---|---|---|---|
| Identità proprietario | UID Auth in `ownerId`; documento `users/{uid}` | `userId` su veicoli e record; `TransferService` scrive temporaneamente **email** in `ownerId` | Normalizzare a UID verificato lato server; censire i record legacy in dry-run prima di togliere alias |
| Riferimento veicolo | ID documento `vehicles/{vehicleId}` | `carId` nelle spese; ID composto in `workshopCars` | DTO lettore con `vehicleId` canonico; mantenere l'ID officina distinto |
| Identità officina | `workshops/{workshopId}.ownerId` = UID meccanico | `workshopId` può essere ID documento o UID; `mechanicId` e `workshopId` coesistono | Specificare due campi distinti e validare il legame al write |
| Prenotazione | `booking_requests/{id}` con `userId`, `mechanicId`, `workshopId`, `vehicleId` | Proposte e messaggi sono array nel documento; quote e intervento usano riferimenti separati | Versionare transizioni e verificare ogni relazione in transazione/backend |
| Denaro | centesimi interi nei nuovi flussi spese/intervento | record legacy e fatture usano rappresentazioni diverse | Definire centesimi nei DTO nuovi e convertitori espliciti ai bordi |
| Date | Timestamp Firestore sui write server, `Date` nelle interfacce UI | stringhe/data locale e conversioni sparse | DTO di persistenza con Timestamp; converter UI con regole di timezone documentate |
| Ruolo | `users/{uid}.userType` = `mechanic` per `isMechanic()` | altri caller usano `role`/`userType`; il proprietario può aggiornare il proprio profilo | Impedire escalation su `userType` lato server; separare dati di ruolo e profilo |

`src/types/database.types.ts` definisce Vehicle, MaintenanceRecord, Workshop, BookingRequest, Quote e Reminder; `src/types/inventory.types.ts` definisce InventoryItem/Movement. Queste interfacce descrivono soprattutto oggetti applicativi e non garantiscono la forma dei documenti o la validazione delle scritture. Il contratto canonico resta **proposto** finché non viene provato su fixture legacy e adottato dai writer.

## Matrice accessi attuale (sintesi delle regole)

Legenda: O = proprietario del documento/veicolo, M = meccanico partecipante/proprietario officina, A = altro utente autenticato, G = guest. `R` lettura, `W` scrittura; `*` indica vincoli incompleti o ampi.

| Dati | O | M | A | G | Osservazione |
|---|---|---|---|---|---|
| `users` | R/W | get R* | list R* | — | Qualunque autenticato può fare query con `limit <= 20`; i documenti includono campi privati. Il ruolo è modificabile dall'owner. |
| `vehicles` | R/W | R* | R* | — | `allow read: if isAuthenticated()` espone l'intero veicolo, non una proiezione pubblica. |
| `workshops` | R | R/W se owner | get/list R | — | Lista con limite 100; dati fiscali e contatto nel medesimo documento. |
| `booking_requests` | R/W parziale | R/W parziale | — | — | Identità protetta in update, ma state machine e array non ancora completi. |
| `quotes` | R/approvazione | R/W | — | — | Creazione verifica `mechanicId`, non il legame completo con booking/veicolo. |
| `maintenance_records` | R/W condizionato | R/W condizionato | — | — | Regole lunghe, già coperte in parte da test emulatori; verificare casi legacy. |
| `expenses`, `fuel_records` | R/W per `userId`, `ownerId` o veicolo | secondo ownership | secondo ownership | — | Gli alias ampliano l'accesso; verificare il proprietario attuale dopo trasferimento. |
| `documents` | R/W | R se `sharedWith` | R se `sharedWith` | — | Il buyer email può update/delete durante trasferimento; Storage usa regole separate. |
| `customers`, `invoices` | get/list condizionati | R/W per `workshopId` o `mechanicId` | — | — | Contengono dati privati/fiscali; leggere insieme ai caller `invoicingStore`. |
| `inventory_items` | — | R/create/update per UID officina | — | — | Delete negato: le schede si archiviano. Quantità e costi sono interni. |
| `inventory_movements` | — | R/create per UID officina | — | — | Registro di sola aggiunta; update/delete negati. Nessuna lettura cliente. |
| `invoice_templates` | — | — | — | — | Nessuna regola esplicita, quindi deny implicito. |

La matrice è una sintesi, non un'autorizzazione positiva per ogni combinazione: i predicati completi sono in `scripts/firebase.rules`. I guest non hanno accesso alle collezioni elencate. Le regole di Storage demo ammettono qualsiasi account Auth `@example.invalid` su qualsiasi path entro 10 MiB: **sono solo per l'emulatore** e non equivalgono a una policy reale.

## Inventario query e indici da verificare

| Caller | Query/operazione | Rischio o verifica |
|---|---|---|
| `UserSearchModal`, `QuickAddCustomerModal`, `ProfileService` | `users` per `userType`, nome, prefisso email o email esatta | B2: query su profili completi; verificare limiti, indici e ricerca senza enumerazione. |
| `WorkshopService` | `workshops` attive per città/provincia/rating, `orderBy(rating)`, `limit(50)` | Verificare indici compositi e proiezione pubblica. |
| `VehicleService`, `useUserData`, `useCarsStore`, `useExpenses` | `vehicles` per `ownerId` o `userId`; record per utente/veicolo | Deduplica legacy, ownership attuale, query senza paginazione. |
| `BookingService`, `QuoteService` | prenotazioni/preventivi per `userId`/`mechanicId`, stato e ordinamento | Indici composti e compatibilità delle query con regole per partecipante. |
| `invoicingStore`, `useMechanicStats` | `invoices`, `customers`, `workshopCars`, `appointments` per officina/meccanico | Alias UID officina, dataset grandi, permessi `get`/`list`. |
| `InventoryService` | `inventory_items` e movimenti per `workshopId` | Indici, quantità concorrenti e isolamento dei costi. |

`firestore.indexes.json` è la base versionata degli indici. L'audit B1 esegue **39 letture/query** su Firestore Emulator con proprietari A/B, officina e guest. Conferma permessi ampi su `users` e `vehicles`, `permission-denied` per ricerca email senza `limit`, preventivi officina filtrati solo per `workshopId` e `invoice_templates`; verifica anche query rappresentative di prenotazioni, manutenzioni, promemoria, spese, fatture e magazzino. L'emulatore non dimostra l'installazione degli indici in un progetto distribuito né copre ogni variante di filtro, dati legacy o dataset grandi. I candidati indici e i caller da correggere sono in [QUERY_E_INDICI.md](QUERY_E_INDICI.md).

## Storage: path osservati

| Path | Writer/reader osservato | Destinazione B3 |
|---|---|---|
| `documents/{uid}/{file}` | `DocumentsListScreen` | Verificare corrispondenza metadati `documents` e cleanup. |
| `vehicles/{uid}/{vehicleId}/documents/{file}` | `AddDocumentScreen` | Consolidare con path canonico e autorizzazione owner. |
| `vehicles/{uid}/photos/{file}`; `vehicles/{vehicleId}/{imageId}` | creazione veicolo; `VehicleService` | Due layout non equivalenti: serve migrazione/lettore compatibile. |
| `profile_photos/{file}` | `ProfileService`, `useProfile` | Il path non codifica UID in modo uniforme; definire owner e revoca. |
| `vehicles/{uid}/inventory/{itemId}/{file}` | `InventoryService` | Privato officina, non cliente. |
| `vehicles/{mechanicId}/interventions/{repairId}/{file}` | `InterventionService` | Autorizzare partecipanti per tipo documento e ritiro. |

Altri path possono essere costruiti dinamicamente da `UploadService` (`options.path`). Prima delle regole reali, censire tutti i caller, i link `getDownloadURL()` già salvati e il comportamento di revoca dei token; fissare MIME, dimensioni, cancellazione e orphan cleanup. Non copiare `storage.demo.rules` in produzione.

## Azioni verificabili successive

1. **B2:** introdurre profilo pubblico/officina separato dai dati privati `users`, chiudere list/get indiscriminati e bloccare l'escalation di `userType`; adeguare i caller email senza `limit` e le query preventivi incompatibili con le regole; test A/B/M/G e query reali nell'emulatore.
2. **B3:** definire schema dei path e matrice Storage con fixture, test di read/write/delete per owner, cliente, officina, altro utente e guest; includere URL tokenizzati e cleanup.
3. **B4/B5:** rimuovere ownership via email solo dopo dry-run legacy, verificare trasferimenti e collegamenti booking/quote/intervento con transazioni e test concorrenza.
