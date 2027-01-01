# MyMechanic — Piano operativo di sviluppo e collaudo

**Aggiornato:** 1 gennaio 2027 · **Responsabile:** Peppe (coordinamento e integrazione) · **Prodotto:** React Native / Expo / React Native Web, per proprietari di veicoli e officine.

## 1. Obiettivi e metodo

Consegnare una versione affidabile, completa e adattiva per iOS, Android e Web/desktop, preservando il lavoro già realizzato. Procedere per incrementi verificabili, senza riscritture indiscriminate. Nello si occupa del collaudo funzionale dell'app e dell'approvazione del rilascio; il team gestisce analisi, sviluppo, test automatici, code review, branch, PR, integrazione, documentazione e riproduzione dei difetti.

**Vincoli non negoziabili**

- Nessun merge su `main`, deploy Firebase, pubblicazione negli store o migrazione di dati reali prima del collaudo e dell'approvazione esplicita di Nello.
- Test e fixture solo sintetici, con progetto Firebase demo/emulatori. Mai usare credenziali, veicoli, targhe, nominativi, documenti o account reali.
- Nuove PR circoscritte, review indipendente sul commit esatto, test automatici e CI integrata. Un lavoro non pubblicato o non revisionato non è completato.
- Ogni cambiamento va controllato per iOS/Android/Web, tema chiaro/scuro, orientamento, resize, touch, mouse e tastiera. La sola build web non dimostra l'esecuzione nativa.
- Le regole parziali e i test superati non equivalgono a certificazione di sicurezza. Segnalare apertamente limiti, regressioni, warning e dipendenze.

## 2. Baseline verificata (checkpoint 1 gennaio 2027)

| Elemento | Stato verificato |
|---|---|
| `main` | `b5490707795e76de946261138032c6b1e9a63cf4` — invariato |
| [`peppe/test-ready`](https://github.com/nellop97/myMeccanich/tree/peppe/test-ready) | Commit applicativo `1598c69b0dd5292c9706cbe2e6bcbde1ebea763a` (prima di questo aggiornamento solo documentale) |
| [Draft PR #26](https://github.com/nellop97/myMeccanich/pull/26) | Integrazione verso `main`, non mergiata |
| [CI applicazione](https://github.com/nellop97/myMeccanich/actions/runs/53125867832) | SUCCESS sul commit `1598c69b`: installazione, TypeScript, lint, test e export web; 33 test applicativi |
| [CI regole Firestore](https://github.com/nellop97/myMeccanich/actions/runs/53125867770) | SUCCESS sul commit `1598c69b`: 73 test emulatori, di cui 33 nuovi sulle prenotazioni |
| [Roadmap #22](https://github.com/nellop97/myMeccanich/issues/22) | Registro attività e avanzamento |
| [Checklist collaudo](COLLAUDO.md) | Scenari manuali per sessioni, veicoli, spese, prenotazioni e layout; ancora da eseguire |

### Lavori già integrati (da non rifare)

| PR | Intervento | Limiti ancora da verificare |
|---|---|---|
| [#23](https://github.com/nellop97/myMeccanich/pull/23) | CI, TypeScript, lint, test e build web | Warning preesistenti e test UI/E2E |
| [#24](https://github.com/nellop97/myMeccanich/pull/24) | Guardrail navigazione e creazione veicoli | Compatibilità visiva e usabilità |
| [#25](https://github.com/nellop97/myMeccanich/pull/25) | Protezioni trasferimento proprietà e suite Firestore | Trasferimenti legacy email→UID, autorizzazione server e revoca accessi |
| [#27](https://github.com/nellop97/myMeccanich/pull/27) | Isolamento sessioni/cache e richieste asincrone | Collaudo con due utenti e ruoli |
| [#28](https://github.com/nellop97/myMeccanich/pull/28) e [#30](https://github.com/nellop97/myMeccanich/pull/30) | Spese reali, centesimi, categorie e lettori legacy | Migrazione record senza `userId`, paginazione e dataset grandi |
| [#29](https://github.com/nellop97/myMeccanich/pull/29) | Integrità storico manutenzioni | Operazioni complesse, ruoli e percorsi non ancora coperti |
| [#31](https://github.com/nellop97/myMeccanich/pull/31) | Modifica marca, modello, anno, senza duplicati | Targa in sola lettura (chiave officina), chilometraggio escluso; smoke UI |
| [#32](https://github.com/nellop97/myMeccanich/pull/32) | Guardrail `booking_requests`: partecipanti, proprietà, ruoli e modifiche | State machine completa, consistenza proposte/preventivi/messaggi, ruoli server, migrazioni e cancellazioni |

### Lavoro sospeso: ambiente di collaudo locale (P0)

- Ramo remoto `peppe/local-test-environment` creato alla base `5292fbe5ef39357cf25f5768b009fe63da8613df`; al checkpoint il puntatore remoto è ancora alla base, **nessuna PR demo pubblicata né integrata**.
- Copia di lavoro locale `agent-local-test-environment`: implementazione preliminare Firebase demo, launcher Auth/Firestore/Storage, configurazione variante Expo dedicata, banner, guardie egress, documentazione `docs/AMBIENTE_TEST.md`, test e smoke SDK. Conservare e recuperare questa copia, non ricominciare da zero se disponibile; se non più disponibile, ricreare solo la demo a partire dal ramo integrato. Non è un artefatto GitHub verificato.
- Verifiche preliminari: 31/31 test app sulla base precedente (26 preesistenti + 5 nuovi), typecheck, lint senza errori ma con warning, export web demo/ordinario offline; avvio reale emulatori Auth/Firestore/Storage e smoke SDK indipendente su account e oggetto sintetici, con test di connessione offline e accesso guest negato nei casi verificati. Non sommare questi 31 test ai 33 del ramo integrato: la suite combinata va rieseguita. Nessuna prova UI in browser (binario locale assente), nessuna prova build nativa.
- Rilievi review ancora da chiudere: `ProfileService.changeEmail` deve rifiutare email non sintetiche **prima** di reauth/update; `ImageService.compressImage` deve bloccare URI esterni **prima** di `getImageInfo`/`new Image().src`; test di regressione dedicati e npm 11.21.3 nelle istruzioni. Controllare altre superfici equivalenti, senza affermare di aver creato un firewall generale.
- Ripartenza: chiudere i rilievi, validare blob e base Git, pubblicare draft PR separata, verificare commit esatto, integrare nel ramo di collaudo dopo review e CI, aggiornare checklist e state. **Non avviare scritture dall'app configurata su Firebase reale.**

## 3. Organizzazione del team multi-agente

| Ruolo | Responsabilità | Confine |
|---|---|---|
| Peppe — coordinatore | Priorità, dipendenze, assegnazione, integrazione, checkpoint, PR #26 e roadmap | Conserva il ramo di collaudo; non approva il proprio lavoro come reviewer indipendente |
| Architettura e qualità | Modelli/DTO, servizi, hook/store, ambiente demo, CI e compatibilità | Nessuna modifica concorrente ai file assegnati ad altri |
| Sicurezza e dati | Policy Firestore/Storage, accessi per ruolo, test emulatori, migrazioni dry-run | No dati reali, deploy o migrazione live |
| UI e funzionalità | Flussi proprietario/officina, componenti adattivi, accessibilità e regressioni | Riusa feature e servizi esistenti, evita duplicati e placeholder ingannevoli |
| Review manager | Revisioni indipendenti, verifica commit esatto, test e contratti, blocker e coordinamento dei conflitti | Non scrive patch da autoapprovare; il coordinatore decide integrazione |

Ruoli logici stabili, non promessa di agenti sempre in esecuzione. Rispettare i limiti di concorrenza/quota disponibili: se necessario ruotare gli sviluppatori conservando sempre una review indipendente. Ogni agente usa una cartella/branch separati sul commit base concordato; all'inizio elenca file e percorsi in scope, dipendenze e test. Se due modifiche toccano gli stessi file, coordinarle prima di scrivere.

### Ciclo di una PR

1. Da `peppe/test-ready` identificare baseline, requisito, caller esistenti, rischi e criteri di accettazione.
2. Implementare una porzione coerente su `peppe/<task>`, con test e aggiornamento documentazione.
3. Pubblicare draft PR verso `peppe/test-ready`, con SHA, file modificati, risultati, limitazioni e scenari di collaudo.
4. Review manager verifica diff completo, blob/commit, ruoli, regressioni, test; i rilievi bloccanti tornano allo sviluppatore. Nessun merge se review non conclusa.
5. Coordinatore costruisce candidato integrato, controlla conflitti, esegue suite combinata, aggiorna il ramo solo a esito positivo e controlla CI remota sul nuovo SHA.
6. Aggiornare PR #26, issue #22, `docs/COLLAUDO.md` e questo piano quando cambia una priorità/checkpoint.
7. Solo alle consegne collaudabili, Nello riceve il nome del ramo, comandi di avvio e scenari brevi. Il team gestisce le correzioni.

**Ripresa dopo interruzione:** salvare prima possibile i commit in branch draft, indicare PR, head SHA esatto, test, file/limiti e prossimo passo. Alla ripartenza rileggere il remoto e riconciliare il lavoro non pubblicato. Non assumere che gli agenti continuino autonomamente a sessione chiusa o durante un limite d'uso.

## 4. Roadmap, in ordine di priorità

P0 = blocca collaudo sicuro o rilascio; P1 = funzionalità essenziali; P2 = qualità/adattività/performance. Le stime sono **dimensioni di lavoro relative** (S: 1 PR circoscritta; M: 2–3 PR; L: 4 o più PR), non date di consegna o garanzie di durata. Sono da ricalibrare dopo audit, review e feedback del collaudo.

### Ondata A — rendere collaudabile l'app (P0, prima di ogni test con scritture)

| ID | Lavoro / owner | Accettazione | Dipendenze / stima |
|---|---|---|---|
| A1 | Recuperare e chiudere demo locale — Architettura | Correzioni email/immagini, test guardie, launcher demo fail-closed, fake project, Auth in memoria, SDK con endpoint loopback, variante nativa distinta; no fallback cloud, funzioni esterne disabilitate; documenti e test sintetici | Primo task; M |
| A2 | Review + integrazione demo — Review, Peppe | PR esatta, test app e Firestore sul candidato, export demo e ordinario, smoke SDK reale riproducibile, CI verde; descrizione dei limiti | A1; S |
| A3 | Smoke browser dedicato — Architettura, Review | Prova web in CI con browser reale e richieste non-loopback bloccate; viewport 375/1280, banner, form, rifiuto email non sintetica, errore offline senza fallback. Eseguire anche smoke UI con emulatori e account sintetici quando possibile | A1/A2; M |
| A4 | Avvio e collaudo funzionale iniziale — UI, Peppe, Nello | Guida Mac (browser, iOS Simulator, Android AVD), setup validato, account A/B/officina, smoke dei flussi critici, segnalazioni e correzioni. Non usare dispositivi fisici o Expo Go con variante non supportata | A2, A3; M |

**Gate G1 — app pronta al primo collaudo:** demo integrata sul commit esatto, CI verde, SDK locale verificato e smoke web eseguito. Nessun uso di produzione. Se un target nativo non è stato costruito/provato, lo stato resta esplicitamente "da verificare". È possibile consegnare un collaudo web limitato prima dei simulatori, dichiarandolo.

### Ondata B — dati e sicurezza (P0, prima del rilascio)

| ID | Lavoro / owner | Accettazione | Dipendenze / stima |
|---|---|---|---|
| B1 | Inventario e contratti dati — Architettura, Sicurezza | Diagramma collezioni, DTO canonici, mappa alias (`vehicleId/carId`, owner UID/email, importi/date, ruoli), matrice lettura/scrittura per attore e inventario query. Determinare dati privati/pubblici, ownership, indici e compatibilità | G1 può procedere in parallelo; M |
| B2 | Privacy profili e accessi — Sicurezza | Audit `users` list/get, ricerca clienti/officine, separazione proiezioni public/private, role escalation e regole con query compatibili. Test A/B/meccanico/guest, niente enumerazione indiscriminata dei profili | B1; L |
| B3 | Storage/documenti — Sicurezza, Architettura | Inventariare tutti i path e lettori: documenti `documents/{uid}/...`, `vehicles/{uid}/{vehicleId}/documents/...`, foto profilo, veicolo, ricambi e interventi; definire policy proposta versionata, owner/ruoli, dimensioni/MIME, deletion/cleanup, link tokenizzati e revoca. Regole demo non sono regole di produzione. Test emulatori e accessi negati/consentiti | B1; L |
| B4 | Proprietà/trasferimenti/condivisione — Sicurezza | Eliminare alias di identità ambigui e permessi residui lato server; validare PIN e transizioni in un backend affidabile, revoca accessi e storico/documenti secondo contratti. Regressioni su trasferimenti pendenti, annullati, accettati, duplicati e ruoli | B1/B2/B3; L |
| B5 | Prenotazioni, interventi, preventivi — Sicurezza, Architettura | Completare state machine per attore, legami quote/booking/workshopCars/repair, aggiornamenti transazionali, integrità messaggi/proposte, cancellazioni legittime, test su più interventi/ricambi e concorrenza | B1/B2; L |
| B6 | Migrazioni e verifica — Architettura, Sicurezza | Script idempotenti in modalità `dry-run` e dataset sintetico/staging autorizzato; report conteggi, mapping UID, quarantena incoerenze, rollback, nessun accesso o modifica dati reali senza via libera | B1–B5; L |

**Gate G2 — sicurezza/dati pronti al rilascio:** nessun blocker P0 noto e non mitigato, matrice accessi validata, policy e migrazioni provate su fixture, test reali della suite emulatore e test E2E sui flussi critici. Prima di deployment reale, revisione separata delle configurazioni effettive e approvazione di Nello; nessuna automatizzazione di deploy.

### Ondata C — completamento funzionalità essenziali (P1)

Sviluppo per incastri piccoli, riutilizzando ciò che esiste; una feature può essere sviluppata in parallelo quando i contratti dati sono definiti, ma non può essere integrata se rende instabili i gate P0.

| ID | Feature / owner | Criteri di accettazione | Dipendenze / stima |
|---|---|---|---|
| C1 | Veicoli e scadenze — UI, Architettura | Verificare creazione/modifica attuale; chilometraggio coerente con storico; decisione su cambio targa e chiavi officina (niente aggiornamento diretto senza migrazione atomica); promemoria e scadenze con stati e navigazione corretti | B1, B4; M |
| C2 | Documenti — UI, Architettura, Sicurezza | Riconciliare collezioni canoniche/sottocollezioni legacy e path; elenco, upload, download, dettaglio, scadenze, rimozione e gestione errori/orfani, progress; accessi corretti su mobile/web | B1/B3; L |
| C3 | Spese e report — UI, Architettura | Verificare totali centesimi, filtri, viste vuote, compatibilità legacy, dataset grandi e paginazione; report CSV/PDF/condivisione con dati realmente calcolati, nessuna funzione fittizia | B1; M |
| C4 | Fatture officina — UI, Architettura | Audit creazione già esistente; elenco, ricerca/filtri, dettaglio, bozze, template PDF, totali verificabili, stato pagamenti e report; separare dati tecnici e fiscali. Non implementare e-fattura/integrazioni fiscali senza specifica dedicata | B1/B2/B5; L |
| C5 | Preventivi e ciclo appuntamento/intervento — UI, Architettura | End-to-end richiesta → proposta/preventivo → approvazione → appuntamento → lavori/ricambi → ritiro/storico; transazioni e stati visibili, annullamento, errore e recupero; test entrambi i ruoli | B5, C4 se necessario; L |
| C6 | Magazzino e contabilità operativa — UI, Architettura | Controllare parti già implementate prima delle aggiunte; quantità, movimenti, impegni ricambi, associazioni interventi, riepiloghi coerenti con fatture; test quantità e concorrenza | B5, C4/C5; L |

**Gate G3 — beta funzionale:** checklist proprietario/officina eseguita con dati sintetici, niente placeholder spacciati per funzioni attive, nessuna perdita di storico o duplicati, casi negativi e loading/error gestiti. Bug P0/P1 bloccanti risolti prima del rilascio.

### Ondata D — qualità trasversale e rilascio (P2 e ultime verifiche)

| ID | Attività / owner | Accettazione | Stima |
|---|---|---|---|
| D1 | Design system — UI | Token tema, spacing e tipografia, componenti riutilizzabili Button/Card/Input/List/Modal/Table; light/dark, focus, contrasto WCAG 4.5:1 testo normale, target almeno 44–48pt | L |
| D2 | Responsive/adaptive — UI | Layout fluidi e navigazione coerente, mobile portrait/landscape/tablet/desktop, layout griglia; nessuno scroll orizzontale indesiderato, tastiera e safe area corrette | L |
| D3 | Performance e resilienza — Architettura | Profiling su liste e render, virtualizzazione/paginazione, listener cleanup, lazy load risorse e code-splitting web quando utile; misure prima/dopo su fixture realistiche | M |
| D4 | Test E2E e regressioni visuali — Review, Architettura | Suite web con viewport, simulatori iOS/Android e test end-to-end di ruoli, rete intermittente, riavvio, errori, temi, rotazione; registrare esiti e bug senza dati reali | L |
| D5 | Release candidate — Peppe, Review | Checklist completa, release notes, piano rollback, migrazioni dry-run, verifica CI esatto SHA, approvazione Nello esplicita; preparare strategie versioning/release e flags senza distribuire | M |

**Gate G4 — GO / NO-GO rilascio:** tutti G1–G3 superati, difetti bloccanti chiusi, CI integrata verde, collaudo funzionale di Nello positivo, approvazione esplicita su commit esatto. Merge/deploy restano separati e non automatici.

## 5. Contratto responsive e test per ogni feature

Breakpoints proposti (dp/CSS px indicativi, basati su larghezza effettiva, non nome dispositivo): ≤359 mobile small; 360–599 mobile; 600–899 tablet; 900–1199 laptop; ≥1200 desktop. Confermare i breakpoint esistenti prima di modificarli e usare `useWindowDimensions`, layout fluidi, max-width e flex, non misure rigide. Test pratici: 320, 375/390, 768, 1024, 1440 px, zoom web, landscape.

- Mobile: colonna singola, target 44–48, bottom nav/hamburger coerenti, scroll e tastiera, safe area, nessun dialog non raggiungibile.
- Tablet: grid/card a 2 colonne quando leggibile, pannelli dove utili, modali dimensionate, orientamento variabile.
- Desktop/Web: sidebar/top nav, liste e tabelle adattive con focus visibile, navigazione da tastiera, hover non indispensabile, max-width e contenuto ridimensionabile.
- Tutti: light/dark, contrasto 4.5:1 testo normale, ruoli/label accessibility, feedback di caricamento/errore/successo, micro-animazioni discrete e rispetto delle preferenze di movimento. Nessun dato sensibile nei log di test.

### Suite minima ad ogni integrazione

- `npm ci`; `npm run typecheck`; `npm run lint` (distinguere errori e warning); `npm test`; `npm run build:web` offline senza pubblicazione.
- `npm ci --prefix tests/firestore-rules`; suite regole emulatore (`npm test --prefix tests/firestore-rules`), progetto demo e dati sintetici.
- Quando A1–A3 saranno integrati: launcher demo, smoke SDK Auth/Firestore/Storage, test fail-closed/egress, smoke browser; test native simulator quando possibile.
- Per ogni feature: caso positivo, input non valido, accesso altro utente/ruolo, doppio invio, errore rete, logout/login e regressione di navigazione. Per storici e denaro: integrità collegamenti, centesimi e concorrenza.
- **Mai** eseguire `firebase deploy`, import reale, report con dati personali, EAS Update/Build di produzione o caricare foto/documenti reali durante il collaudo.

## 6. Cosa dovrà fare Nello (solo test)

Il team prepara e consegna comandi precisi sulla build/commit validati. Prima di G1 non chiedere scritture nell'app: il normale `expo start` non assicura isolamento Firebase. Dopo G1 utilizzare esclusivamente l'ambiente demo e la guida che sarà versionata come `docs/AMBIENTE_TEST.md`.

1. Avviare il ramo di collaudo con configurazione demo e verificare il banner giallo "TEST LOCALE · solo dati sintetici". Se manca, fermarsi.
2. Aprire Web, poi iOS Simulator e Android Emulator standard quando le build dedicate saranno disponibili (mai Expo Go/client reale o device fisico non supportato).
3. Registrare due proprietari e un'officina con email `@example.invalid`, password sintetiche e veicoli/file inventati. Eseguire `docs/COLLAUDO.md` al checkpoint indicato.
4. Segnalare solo piattaforma, ruolo, schermata, passaggi, atteso/riscontrato, screenshot/log facoltativi senza dati personali. Il team riproduce e corregge.
5. Ripetere i test interessati dopo le patch e approvare esplicitamente o rifiutare il rilascio. Nessuna gestione di branch/PR o review richiesta a Nello, salvo il checkout/avvio descritto nella consegna.

## 7. Definition of Done e registro avanzamento

Un task è completato soltanto quando codice e test sono pubblicati nel ramo dedicato, review indipendente positiva sullo SHA esatto, integrazione senza regressioni, CI remota verde, documentazione aggiornata e limitazioni chiare. Il collaudo manuale ha un suo stato distinto e non viene sostituito dalle suite automatiche.

Stati da usare: **Da fare → In sviluppo → In review → Integrato → Collaudato**. Un task sospeso mantiene lo stato e un checkpoint esplicito, non viene marcato completato. Gli esiti tecnici vanno nel registro [#22](https://github.com/nellop97/myMeccanich/issues/22); il ramo in collaudo è tracciato dalla [PR #26](https://github.com/nellop97/myMeccanich/pull/26). Aggiornare questo piano a ogni cambio di fase o priorità rilevante.

### Prossimo sprint (ordine vincolante)

- [ ] A1: recupero demo e fix cambio email/URI immagine, test e doc con npm 11.21.3.
- [ ] A2: pubblicazione draft, review esatta, integrazione demo e suite combinate.
- [ ] A3: smoke UI browser in CI, correzioni emerse; ripetere sullo SHA integrato.
- [ ] A4: consegnare collaudo web, poi simulatori nativi con limiti dichiarati; raccogliere bug.
- [ ] B1: in parallelo alla stabilizzazione demo, inventario contratti dati e permessi (solo analisi e fixture); pianificare B2/B3.
- [ ] B2/B3: PR circoscritte privacy profili e Storage/documenti, con copertura regressione e nessun deploy.

**Fuori scope salvo nuova decisione:** analisi immagini tramite AI/backend esterni, fatturazione elettronica/integrazione fiscale, distribuzione store e migrazioni effettive di produzione. Il piano non implica che tali attività siano state autorizzate o eseguite.
