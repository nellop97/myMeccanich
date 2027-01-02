# B1 — query, indici e confini di accesso

**Base:** analisi statica del codice client, `scripts/firebase.rules`, `firestore.indexes.json` e `firebase.json` al 2 gennaio 2027. Le tabelle distinguono un indice **presente** da un **candidato da provare**: la lettura del JSON non dimostra che la query funzioni né che l'indice sia installato in un progetto. Le prove con account sintetici sono nel task B1 separato.

## Query e indice composto

`=` indica uguaglianza, `in` un filtro `in`, `↑/↓` l'ordinamento. Gli indici a singolo campo sono gestiti da Firestore salvo override; qui si elencano soprattutto le combinazioni.

| Caller | Query client | Indice versionato / verifica |
|---|---|---|
| `src/components/UserSearchModal.tsx:70` | `users`: `userType = user`, `firstName ↑`, `limit 20` | Presente `userType ↑, firstName ↑`. La query legge comunque documenti profilo completi. |
| `UserSearchModal.tsx:78` | `users`: `userType = user`, intervallo prefisso `email`, `limit 20` | Presente `userType ↑, email ↑`. Verificare che il filtro nome/email non esponga più campi di quelli necessari. |
| `src/components/QuickAddCustomerModal.tsx:80`, `src/services/ProfileService.ts:273` | `users`: `email = ...`, **senza `limit`** | La regola `users` richiede `request.query.limit <= 20`: questi due caller sono candidati a `permission-denied`; verificare con emulatore. Un indice non risolve il permesso. |
| `src/hooks/useUserData.ts:138`, `src/store/useCarsStore.ts:193` | `vehicles`: `ownerId = uid`, `isActive = true`, `createdAt ↓` | Presente con `isActive ↑, ownerId ↑, createdAt ↓` (ordine dei due filtri `=` invertito). Provare la query reale. |
| `src/services/VehicleService.ts:102`, `src/hooks/useExpenses.ts:45` | `vehicles`: `ownerId = uid` | Indice a singolo campo. `useExpenses` esegue anche `userId = uid` per legacy. |
| `src/hooks/useUserData.ts:197` | `maintenance_records`: `vehicleId in batch`, `status = completed`, `completedDate ↓`, `limit 5` | Presente `status ↑, vehicleId ↑, completedDate ↓`; provare `in` e regole per ciascun record della fixture. |
| `src/services/MaintenanceService.ts:88` | `maintenance_records`: `vehicleId =`, `isVisible = true`, `date ↓` | Presente `isVisible ↑, vehicleId ↑, date ↓`. |
| `MaintenanceService.ts:419` | `maintenance_records`: `vehicleId =`, `type =`, `isVisible = true`, `date ↓` | **Candidato mancante:** nessun indice include `type` insieme a questi campi. |
| `src/hooks/useUserData.ts:248` | `reminders`: `ownerId = uid`, `status in [active, overdue]`, `dueDate ↑`, `limit 10` | Presente `ownerId ↑, status ↑, dueDate ↑`. |
| `src/services/BookingService.ts:108` | `booking_requests`: `userId =`, `status in ...` opzionale, `limit 100` | Per variante senza status: singolo campo. **Candidato mancante** per variante con status: `userId, status`; verificare indice/merge automatico. |
| `BookingService.ts:134`, `:630` | `booking_requests`: `workshopId =`, `mechanicId =`, `status in ...` opzionale, `createdAt ↓`, `limit 100/50` | Presente `workshopId ↑, mechanicId ↑, createdAt ↓` senza status. **Candidato mancante** per variante con status. |
| `BookingService.ts:327`, `:667` | `booking_requests`: `mechanicId =`, `status in ...`, `limit 100` | Nessun indice composto dedicato; verificare se basta il merge degli indici a singolo campo. |
| `src/services/QuoteService.ts:98`, `:117`, `:141`, `:323` | `quotes`: `bookingRequestId =, createdAt ↓`; oppure `userId/workshopId =`, `status in` opzionale, `createdAt ↓`; oppure `workshopId =`, `createdAt >=`, `createdAt ↓` | **Candidati mancanti:** `firestore.indexes.json` non contiene indici `quotes`. Inoltre `getQuotesByBooking` (`bookingRequestId` solo), `getWorkshopQuotes` e `generateQuoteNumber` (`workshopId` solo) non vincolano `userId` o `mechanicId`, campi richiesti dal predicato di lettura: possibile `permission-denied` distinto da un indice mancante. Solo la variante `getWorkshopQuotes` senza status è stata riprodotta nell'audit B1; provare le altre. |
| `src/services/WorkshopService.ts:88` | `workshops`: `isActive = true`, città/provincia opzionali, `rating >=` opzionale, `rating ↓`, `limit 50` | Presenti `isActive ↑, rating ↓` e `address.city ↑, isActive ↑, rating ↓`. **Candidati mancanti** per provincia e combinazioni città+provincia. |
| `src/store/workshopStore.ts:158`, `:264` | `workshopCars`: `workshopId =, isActive =, entryDate ↓`; `appointments`: `workshopId =, scheduledDate ↓`, `limit 50` | Entrambi presenti. |
| `src/store/invoicingStore.ts:249`, `:392`, `:426`, `:573` | `invoices`: `workshopId =`, intervallo `issueDate`, `issueDate ↓`, `number ↓` opzionale; `customers`/`invoice_templates`: `workshopId =, name ↑` | Presenti i due indici fatture e quello `customers`; **nessun indice `invoice_templates`**. Quest'ultima collezione non ha nemmeno un `match` nelle regole: deny implicito. |
| `src/services/InventoryService.ts:165`, `:310` | `inventory_items`: `workshopId =`; `inventory_movements`: `workshopId =` e secondo campo dinamico `field =` | Il secondo filtro dipende dal caller: verificare i valori ammessi e gli indici eventualmente necessari; nessun composto dedicato versionato. |

`src/services/MaintenanceService.ts:67` esegue inoltre una query diagnostica `maintenance_records` con il solo `limit(10)` quando non trova record per il veicolo. La regola di lettura è per record/partecipante: la query globale non dimostra tale relazione e può fallire con `permission-denied`; non è stata eseguita nell'audit B1. Il codice tenta di stampare ID e campi campione se la query riesce: evitare logging di dati di altri utenti nelle correzioni.

Altri caller con query semplici o filtri legacy: `src/services/TransferService.ts` (`vehicle_transfers`, `maintenance_records`, `documents`, `vehicle_photos`, `reminders`), `src/services/VehicleViewRequestService.ts`, `src/services/ReminderService.ts`, `src/store/useCarsStore.ts`, `src/hooks/useMechanicStats.ts`. Verificare queste query nelle prove B1 per ruolo e nel collaudo dei flussi B4/B5. Le query senza `limit` su liste grandi richiedono anche un lavoro di paginazione separato.

## Matrice dei confini da verificare

`A` = proprietario A, `B` = altro proprietario autenticato, `M` = meccanico, `G` = guest. Riportiamo la **regola attuale**, non il permesso desiderato. `R` = get/list secondo il testo, `W` = write con vincoli; `*` = eccezione o permesso ampio da restringere.

| Collezione | A | B | M | G | Evidenza e test richiesto |
|---|---|---|---|---|---|
| `users` | get/W proprio; list R* | list R* fino a 20 | get R* di qualsiasi profilo; list R* | — | `scripts/firebase.rules:55`: commento parla di soli meccanici, ma il predicato `list` controlla autenticazione e limite, non `userType`. `update` non blocca `userType`/`role`: rischio escalation. Testare profilo A letto da B via list, da M via get, e modifica ruolo. |
| `vehicles` | R/W se owner o alias `userId` | R* | R* | — | `rules:93–169`: ogni autenticato può leggere tutti i veicoli. Testare get/list altro owner e alias stale dopo trasferimento. |
| `workshops` | get/list R | get/list R | R/W se owner | — | `rules:965–985`: list richiede `limit <= 100`; ricerca client ne usa 50. Valutare proiezione pubblica distinta dai campi fiscali. |
| `booking_requests` | R/W partecipante | — | R/W partecipante | — | `rules:989–1128`: query devono implicare `userId == uid` oppure `mechanicId == uid`; `workshopId` solo non basta. Provare stato e messaggi per entrambi i ruoli. |
| `quotes` | R/approvazione | — | R/W se `mechanicId` | — | `rules:1131–1154`: le query per `workshopId` o `bookingRequestId` del servizio non implicano `userId == uid` o `mechanicId == uid`. La query `getWorkshopQuotes` senza status è stata negata nell'audit emulatore; le altre varianti restano ipotesi statiche. |
| `documents` Firestore | R/W proprio | R se `sharedWith` | R se `sharedWith` | — | `rules:582–613`: update/delete del buyer durante trasferimento usa email Auth. Confrontare con Storage, che non eredita questi permessi. |
| `customers`, `invoices` | secondo relazione | — | get/list/W se owner officina | — | `rules:277–302, 451–476`: controlli per `workshopId` o `mechanicId`; testare ID officina diverso da UID. |
| `inventory_items`, `inventory_movements` | — | — | Item: R/create/update, delete negato; movimenti: R/create, update/delete negati | — | `rules:1195–1223`: `workshopId` deve coincidere con UID mechanic e la creazione movimento richiede `createdBy == uid`. Dati privati di costo/fornitore; mutabilità del registro dei movimenti negata. |
| `invoice_templates` | — | — | — | — | Nessuna regola: il caller `invoicingStore` non può leggere/scrivere come client. |

Per B2, una query Firestore autorizzata restituisce l'intero documento: un filtro `where` o un `limit` non crea una proiezione privata/pubblica. Separare i documenti esposti in collezioni/proiezioni adatte e bloccare l'escalation del ruolo prima di aprire la ricerca. Per B3, `firebase.json` configura solo le regole Firestore; `storage.demo.rules` è permissivo per qualunque utente Auth `@example.invalid` su qualsiasi path entro 10 MiB. Non è una policy di produzione. Inventariare path, owner, lettori, MIME/dimensioni, URL tokenizzati e cleanup prima di scrivere regole reali.

## Criterio di chiusura B1

1. Eseguire i caller rappresentativi contro emulatori con A/B/M/G e fixture sintetiche, registrando successi, `permission-denied` e query che richiedono indici. Non usare dati o credenziali reali.
2. Confrontare gli indici candidati con errori delle query reali; l'emulatore può non riprodurre tutti i controlli degli indici di produzione. Non aggiungere indici basandosi solo su questa tabella.
3. Collegare i risultati ai contratti DTO e aggiornare la matrice prima delle PR B2/B3.
