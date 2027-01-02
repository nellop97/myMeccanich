# B1 — proposta dei DTO di persistenza

**Stato:** contratto proposto, non implementato. Analisi statica del 2 gennaio 2027; nessun record o dato reale è stato letto o migrato. Questo documento completa la mappa in [CONTRATTI_DATI.md](CONTRATTI_DATI.md) e definisce una forma verificabile per i task B2–B6. I writer attuali restano invariati finché regole, migrazione e test su fixture non saranno pronti.

## Regole comuni

| Campo/concetto | Contratto proposto | Compatibilità attuale |
|---|---|---|
| Identità | `ownerUid`, `customerUid`, `mechanicUid` sono UID Firebase Auth; mai email usate come autorizzazione. L'ID del documento officina è `workshopId`, distinto dall'UID del meccanico. | I documenti usano `ownerId`, `userId`, `mechanicId`, `workshopId`. `TransferService` scrive anche un'email in `ownerId` durante l'accettazione. |
| Denaro | Interi `*Cents` in valuta `EUR`; `Number.isSafeInteger`, non negativi salvo movimenti/crediti esplicitamente tipizzati. Calcolare totali e IVA in centesimi con regola di arrotondamento unica. | Spese normalizzate in centesimi solo in lettura; i documenti `expenses.amount`, quote, fatture e interventi usano numeri in euro. |
| Istanti | Firestore `Timestamp` per `createdAt`, `updatedAt`, conferme, scadenze con ora; `serverTimestamp()` sui write server. Conversione a `Date` solo al confine UI. | `database.types.ts` espone `Date`; vari servizi convertono ricorsivamente `Timestamp`, altri store salvano ISO stringhe nello stato locale. |
| Giorni civili | `YYYY-MM-DD` per date senza ora (fattura, giorno spesa, scadenza documenti), con timezone di interpretazione esplicita. | `normalizeExpenseDate` accetta ISO, giorno locale, `Date` e `Timestamp`; `Invoice.issueDate/dueDate` sono stringhe senza validazione uniforme. |
| ID documento | Usare la chiave Firestore come ID sorgente; se persiste un campo `id`, deve coincidere con la chiave. | Alcuni writer salvano `id` nel documento, altri lo aggiungono soltanto dopo `getDoc`. |
| Lettura legacy | Converter esplicito da `unknown` → DTO valido oppure `quarantine` con motivo. Mai attribuire ownership per sola email o scegliere in silenzio tra alias discordanti. | Molti caller fanno cast diretto (`as Vehicle`, `as BookingRequest`); il lettore spese scarta già alias discordanti. |

Il suffisso `Uid` indica l'identità autenticata; `Id` indica un documento. Nella transizione si può mantenere il nome fisico esistente e introdurre questi nomi nel DTO normalizzato. Rinominare i campi memorizzati richiede prima regole e migrazione in dry-run.

## DTO minimi proposti

Questi sono contratti logici per le fixture e i converter, non interfacce già presenti nel codice.

| DTO / collezione | Campi obbligatori proposti | Privacy e legami da verificare |
|---|---|---|
| `UserPrivateRecord` / `users/{uid}` | `uid`, `userType` validato dal server, `email`, `firstName`, `lastName`, `createdAt`, `updatedAt` | Email, telefono, indirizzo, foto e dati fiscali sono privati. Il client può aggiornare solo i campi profilo consentiti, mai il ruolo. La ricerca usa una proiezione separata. |
| `WorkshopPublicRecord` / `workshops/{workshopId}` | `workshopId`, `mechanicUid`, `name`, `address` pubblico, `isActive`, `createdAt`, `updatedAt` | Contatti e informazioni mostrate nella ricerca sono pubbliche agli attori previsti; partita IVA e dati operativi privati devono avere collocazione distinta. `mechanicUid` deve esistere ed essere abilitato. |
| `VehicleRecord` / `vehicles/{vehicleId}` | `vehicleId`, `ownerUid`, `make`, `model`, `year`, `licensePlate`, `isActive`, `createdAt`, `updatedAt` | VIN, targa, posizione, foto, costi e privacy settings sono privati. `ownerUid` prevale sull'alias `userId`; trasferimento richiede transizione server e UID destinatario. |
| `ExpenseRecord` / `expenses/{expenseId}` | `expenseId`, `ownerUid`, `vehicleId`, `amountCents`, `currency: 'EUR'`, `category`, `dateDay`, `createdAt` | `vehicleId` deve riferire un veicolo attivo del proprietario al write. Importo e descrizione sono privati. |
| `MaintenanceRecord` / `maintenance_records/{id}` | `id`, `vehicleId`, `ownerUid`, `dateDay`, `type`, `description`, `mileage`, `verifiedByWorkshop`, `createdAt`, `updatedAt` | Se `verifiedByWorkshop`, richiedere `bookingId`, meccanico e legame transazionale. Costi e documenti possono essere nascosti al nuovo owner secondo il contratto di trasferimento. |
| `BookingRecord` / `booking_requests/{id}` | `id`, `customerUid`, `mechanicUid`, `workshopId`, `vehicleId`, `status`, `createdAt`, `updatedAt` | `workshops/{workshopId}.ownerId` deve uguagliare `mechanicUid`; `vehicles/{vehicleId}.ownerId` deve uguagliare `customerUid` all'avvio. Snapshot di nome/targa per UI non conferiscono accesso. |
| `QuoteRecord` / `quotes/{id}` | `id`, `bookingId`, stessi quattro riferimenti della prenotazione, `status`, `revisionNumber`, `subtotalCents`, `vatCents`, `totalCents`, `createdAt`, `updatedAt` | I riferimenti devono coincidere con booking; solo il cliente decide approvazione/rifiuto e solo il meccanico emette/revisiona. |
| `WorkshopCarRecord` / `workshopCars/{id}` | `id`, `mechanicUid`, `customerUid`, `workshopId`, `vehicleId?`, `repairs[]`, `createdAt`, `updatedAt` | L'ID composto attuale non è un'autorizzazione. Escludere supplier/purchaseCost dalla vista cliente; collegare ogni repair a booking quando nasce da prenotazione. |
| `InvoiceRecord` / `invoices/{id}` | `id`, `mechanicUid`, `workshopId`, `number`, `type`, `status`, `issueDay`, `items[]`, `subtotalCents`, `vatCents`, `totalCents`, `createdAt`, `updatedAt` | Dati fiscali e pagamento sono privati officina; `carId`/`repairId` sono riferimenti opzionali da verificare, non prova di ownership. Nessuna e-fattura implicita. |
| `InventoryItemRecord` / `inventory_items/{id}` | `id`, `mechanicUid`, `name`, `quantityOnHand`, `unit`, `purchaseCostCents`, `salePriceCents`, `archived`, `createdAt`, `updatedAt` | Fornitore, prezzo d'acquisto e stock sono solo officina. `inventory_movements` registra variazioni collegate in transazione. |
| `DocumentRecord` / `documents/{id}` | `id`, `ownerUid`, `vehicleId`, `storagePath`, `name`, `mimeType`, `sizeBytes`, `createdAt` | Path e metadata devono essere coerenti; non usare un download URL tokenizzato come unica prova di accesso. Revoca e cleanup definiti in B3. |

Per `UserPrivateRecord`/`WorkshopPublicRecord` la separazione è una **decisione proposta**: il runtime attuale legge profili completi da `users`, mentre le regole consentono query a tutti gli autenticati con limite. B2 deve disegnare la proiezione e aggiornare i caller insieme alle regole. `DocumentRecord` richiede B3 perché i path Storage attuali sono molteplici.

## Mappa di conversione e quarantena

| Sorgente | Converter proposto | Rifiutare/quarantinare se |
|---|---|---|
| `vehicles.ownerId`, `vehicles.userId` | `ownerUid = ownerId` se è UID verificato; `userId` solo fallback se `ownerId` manca e la relazione è verificabile | Due UID discordanti; `ownerId` è email; trasferimento pendente con identità ambigua. Non riscrivere automaticamente. |
| `expenses.vehicleId`, `expenses.carId` | `vehicleId = vehicleId ?? carId`; normalizzare categoria tramite `normalizeExpenseCategory`; `amount` euro → `amountCents` tramite parsing controllato | Alias discordanti, owner diverso, importo/data invalida, veicolo assente. `normalizeExpenseRecords` è il riferimento di lettura corrente. |
| `maintenance_records.ownerId/userId` | UID canonico verificato con veicolo; importi euro → centesimi; `date` → giorno civile se l'intervento non ha ora significativa | Owner incoerente con veicolo o booking, costi non finiti, storico attestato senza collegamenti richiesti. |
| `booking_requests.workshopId/mechanicId` | `workshopId` resta ID documento; `mechanicUid = mechanicId`; prezzi euro legacy → centesimi; Timestamp → Date solo per UI | Officina inesistente o owner diverso, veicolo non del cliente, `interventionCarId` non coerente. |
| `quotes.bookingRequestId`, importi | `bookingId = bookingRequestId`; normalizzare totali e revisioni | Partecipanti diversi dal booking, somma delle voci diversa dal totale oltre tolleranza di arrotondamento definita. |
| `invoices.workshopId/mechanicId`, `carId` | Distinguere UID meccanico da ID officina; mappare importi/righe a centesimi; `issueDate/dueDate` → giorni civili validati | Officina ambigua, numero duplicato per ambito, riga/totale incoerenti. |
| `inventory_items.purchaseCost/salePrice` | Valori euro → centesimi conservando il documento originale finché i caller non migrano | Quantità negativa non giustificata, unità sconosciuta, costi non finiti. |

La quarantena deve produrre soltanto ID sintetici/contatori nei test e, per dati veri, richiederà autorizzazione separata prima di qualunque scansione o modifica. Una migrazione B6 deve essere idempotente, distinguere `dry-run` da apply, registrare conteggi e rollback, e non inferire UID da una stringa email senza fonte affidabile.

## Evidenze nel codice e scelte ancora aperte

- `src/types/database.types.ts`: `Vehicle`, `BookingRequest`, `Quote`, `MaintenanceRecord` usano `Date` e importi `number`; i servizi `BookingService` e `QuoteService` convertono ricorsivamente `Timestamp` in `Date`. Serve un tipo per documento distinto dal tipo UI.
- `src/utils/expenseData.ts`: `NormalizedExpense.amountCents`, alias `vehicleId/carId`, fallback `ownerId/userId` del veicolo, data legacy e scarto record incoerenti. `src/screens/user/AddExpenseScreen.tsx` e `src/store/useCarsStore.ts` persistono ancora `amount` in euro.
- `src/services/TransferService.ts`: scrive `buyerEmail` in `vehicles.ownerId`; finché esiste questo caso, un converter non può dichiarare tutti gli `ownerId` UID. B4 deve risolverlo lato server.
- `src/services/BookingService.ts`: usa `workshopId` e `mechanicId`, crea un `workshopCars` con ID composto e salva `interventionRepairId`; `src/services/InterventionService.ts` scrive costo e collegamento allo storico. Le relazioni richiedono validazione transazionale.
- `src/store/invoicingStore.ts`: `Invoice` ha giorni come stringhe, importi euro e `workshopId` impostato all'UID meccanico; il numero progressivo è generato in transazione. Un ID officina separato cambia il contratto e richiede adeguamento dei caller/regole.
- `src/types/inventory.types.ts`: i tipi del magazzino usano già `Timestamp` ma `purchaseCost`/`salePrice` sono numeri in euro. La proiezione cliente deve escludere costi di acquisto e fornitore.

**Decisioni B1 ancora da validare con fixture ed emulatori:** confine preciso public/private di profili e officine; conversione di date legacy con timezone; compatibilità dei campi fisici durante la migrazione; mapping UID affidabile per i trasferimenti; arrotondamento IVA e fatture; indice/query e permessi coerenti per ogni actor. Nessuna di queste proposte modifica le autorizzazioni attuali.
