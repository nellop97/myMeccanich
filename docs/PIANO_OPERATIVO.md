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
| `main` al checkpoint iniziale | `b5490707795e76de946261138032c6b1e9a63cf4`; superato dal merge autorizzato registrato in fondo al piano |
| [`peppe/test-ready`](https://github.com/nellop97/myMeccanich/tree/peppe/test-ready) | HEAD `0e5823a145a24858a709e7d2473ba9e91ccf9ca7`; applicazione alla base `1598c69b0dd5292c9706cbe2e6bcbde1ebea763a` più commit documentale |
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

### A1 — ambiente di collaudo locale (P0)

- Il vecchio ramo remoto `peppe/local-test-environment` resta fermo a `5292fbe5ef39357cf25f5768b009fe63da8613df`; nessuna PR A1 è ancora pubblicata. La copia locale citata nel checkpoint non è stata recuperata, quindi la demo è stata ricostruita sul checkout aggiornato del ramo di collaudo.
- Candidato A1 salvato sul branch locale `peppe/demo-isolation`; la review ha richiesto un ultimo allineamento degli schemi URI iOS, quindi PR remota non ancora aperta. Include launcher e configurazione Firebase emulator-only, fake project `demo-mymechanic`, Auth in memoria, host loopback con fail-closed, variante Expo nativa separata, banner, allowlist egress JS/CSP Web locale, email sintetiche su registrazione/login/reset, push/AI/API marche disabilitati, singleton Firebase condiviso e guida `docs/AMBIENTE_TEST.md`.
- Verifiche locali sul candidato: suite app **47/47**, suite Firestore **73/73**, smoke SDK Auth/Firestore/Storage **PASS** con account e file sintetici, typecheck **PASS**, lint **0 errori e 357 warning** (368 al checkpoint precedente), export web ordinario e demo **PASS**, `git diff --check` pulito. Gli export locali sono stati eseguiti con `--max-workers 1` per il limite di memoria del workspace.
- La review indipendente sul diff completo è in corso. Nessuna prova UI in browser o build nativa iOS/Android è stata eseguita; i comandi e i vincoli sono nella guida ambiente. La guardia non è un firewall di sistema e non governa navigazione esplicita o ogni SDK nativo.
- Prossimo passo: chiudere la review, salvare il candidato su branch dedicato, pubblicare draft PR verso `peppe/test-ready`, verificare CI sullo SHA esatto e integrare nel ramo di collaudo solo dopo review/test verdi. **Non avviare scritture dall'app configurata su Firebase reale.**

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

- [x] A1: recupero demo e fix cambio email/URI immagine, test e doc con npm 11.21.3.
- [x] A2: pubblicazione draft, review esatta, integrazione demo e suite combinate.
- [x] A3: smoke UI browser in CI, correzioni emerse; ripetere sullo SHA integrato.
- [ ] A4: consegnare collaudo web, poi simulatori nativi con limiti dichiarati; raccogliere bug.
- [ ] B1: in parallelo alla stabilizzazione demo, inventario contratti dati e permessi (solo analisi e fixture); pianificare B2/B3.
- [ ] B2/B3: PR circoscritte privacy profili e Storage/documenti, con copertura regressione e nessun deploy.

**Fuori scope salvo nuova decisione:** analisi immagini tramite AI/backend esterni, fatturazione elettronica/integrazione fiscale, distribuzione store e migrazioni effettive di produzione. Il piano non implica che tali attività siano state autorizzate o eseguite.


### Avanzamento 1 gennaio 2027 — ambiente demo integrato

- [x] A1: ambiente demo isolato, guardie rete/email/URI, smoke emulatori e documentazione completati. PR [#33](https://github.com/nellop97/myMeccanich/pull/33), review indipendente APPROVED sullo SHA esatto `eefd1178350cd1e2bef826f6a3c9a6e8817b8869`, CI app PR verde.
- [x] A2: PR #33 integrata solo in `peppe/test-ready` con squash `299d13b8daade10d01355337f2c348968e04af64`. CI Firestore run [53170295856](https://github.com/nellop97/myMeccanich/actions/runs/53170295856) e CI app run [53170295906](https://github.com/nellop97/myMeccanich/actions/runs/53170295906) verdi.
- [ ] A3: smoke UI browser automatico in CI ancora da implementare/verificare sul commit integrato.
- [ ] A4: collaudo funzionale manuale web/iOS/Android del proprietario, con la guida `docs/AMBIENTE_TEST.md`; non sostituito dalle verifiche automatiche.
- La PR integrata [#26](https://github.com/nellop97/myMeccanich/pull/26) verso `main` resta Draft finché A3/A4 e il gate G1/G4 non sono completati. Review aggregata indipendente raccomanda di non promuovere prima di tali gate.
- La review agent ha approvato #33 indipendentemente, ma GitHub non consente al connector autenticato come autore di registrare una review formale APPROVE sulla propria PR. Nessun deploy.


### Avanzamento 1 gennaio 2027 — integrazione su main

- La PR consolidata [#26](https://github.com/nellop97/myMeccanich/pull/26) è stata integrata su `main` con squash commit `a932071afef0e9ad6d4674116ecc5084741a7435`; comprende il contenuto delle PR #23/#24/#25/#27, le integrazioni successive fino a #33 e la documentazione della demo.
- CI sul ramo di collaudo al commit `fc10d597bd329b6aa131a05ed5f2ade3c53491cc`: app run [53170614789](https://github.com/nellop97/myMeccanich/actions/runs/53170614789) e Firestore run [53170614743](https://github.com/nellop97/myMeccanich/actions/runs/53170614743) entrambe verdi prima del merge. Verificare anche la CI post-merge su `main`.
- Le PR individuali #23, #24, #25 e #27 sono state chiuse come sostituite da #26; i loro cambiamenti sono già inclusi nell’integrazione consolidata.
- L’owner ha autorizzato esplicitamente il merge su `main`. Il gate manuale resta distinto: smoke UI browser A3 e collaudo funzionale multipiattaforma A4 non sono attestati come completati. Nessun deploy di produzione è stato eseguito.
- Prossimo lavoro: completare A3, consegnare ad Nello la guida `docs/AMBIENTE_TEST.md` per A4, registrare gli esiti e aggiornare roadmap #22 prima di segnare la release pronta.

### Avanzamento locale 1 gennaio 2027 — smoke browser A3

- A3 è stato implementato in questa copia di lavoro: Playwright avvia Expo Web demo con gli emulatori Auth/Firestore/Storage e controlla i viewport 375/1280 px, il banner, il form, il rifiuto di email non sintetiche, l'errore offline e l'assenza di richieste non loopback. Il pulsante di accesso espone ora ruolo e nome accessibile; l'errore di login resta visibile nel form oltre al toast.
- Esito locale: **2/2 smoke browser verdi**, **47/47 test applicativi verdi**, typecheck PASS, lint **0 errori / 357 warning**. La [draft PR #34](https://github.com/nellop97/myMeccanich/pull/34) contiene A3 sullo SHA `6996caf43e0fac15c4d34dc5e56a469197febd47`, base `main` `0b27a3900b4ecb8706790b12f056645f1a494c9f`. La [CI remota 53193038992](https://github.com/nellop97/myMeccanich/actions/runs/53193038992) è verde, incluso lo step smoke browser. Review indipendente e integrazione restano pendenti. A3 è **In review**.
- La cartella locale è un archivio senza `.git`; la pubblicazione è avvenuta tramite il repository GitHub collegato. A4 resta da eseguire da Nello con la guida `docs/AMBIENTE_TEST.md`; nessun collaudo nativo o deploy è attestato.

### Avanzamento locale 1 gennaio 2027 — inventario B1

- Creato [l'inventario dei contratti dati](CONTRATTI_DATI.md) nella [draft PR #35](https://github.com/nellop97/myMeccanich/pull/35): mappa collezioni, alias UID/email e `vehicleId/carId`, matrice accessi, query/indici da verificare e path Storage osservati. B1 è **In sviluppo**: analisi statica completata, verifiche query A/B/officina/guest con emulatori e decisioni sui DTO ancora da fare.
- Rilievi prioritari per B2/B3: `users` consente list a ogni autenticato con `limit <= 20` e get a ogni meccanico; il proprietario può aggiornare `userType`. `vehicles` consente read a ogni autenticato. `invoice_templates` ha caller senza regole esplicite. Storage demo è permissivo per account sintetici e non è una policy di produzione. Questi punti richiedono PR separate e test emulatori prima di modificare le regole.
- Ordine operativo: verificare CI e review indipendente di A3 sullo SHA esatto; completare B1 con prove query su fixture; preparare B2 privacy profili e B3 policy Storage; consegnare A4 solo da un ramo demo verificato. Il merge storico su `main` non attesta G1 o G4.

### Avanzamento 2 gennaio 2027 — merge autorizzato A3 e B1

- Dopo la verifica e l'autorizzazione esplicita dell'owner, la PR #34 è stata integrata su `main` con squash `f5974b7a020c307faa687bfcc20f2e088117d5e0`. La PR #35 è stata integrata con squash `5107880bc4a250be7b8bf8ed357e7090ba11732d`, ora HEAD di `main`. Le CI delle PR erano verdi sugli SHA indicati sopra.
- A3 è **Integrato** per lo smoke Web automatico. La CI post-merge [53193890420](https://github.com/nellop97/myMeccanich/actions/runs/53193890420) aveva trovato un selettore ambiguo nel test offline; la [PR #36](https://github.com/nellop97/myMeccanich/pull/36) ha corretto il solo test ed è stata integrata con squash `8b2046b09fc5fd469834fafa64018a4c393143a3`. La [CI finale 53203099138](https://github.com/nellop97/myMeccanich/actions/runs/53203099138) su `main` è **SUCCESS**, incluso lo smoke browser. B1 ha l'inventario **Integrato**, ma il task resta **In sviluppo** per prove query con fixture e decisioni DTO. A4 e la costruzione/prova iOS/Android restano **Da fare**. Nessun deploy.
- La cartella locale resta un archivio senza `.git`. Il checkpoint remoto immediato è registrato anche nella roadmap #22; questo paragrafo locale sarà da includere nel prossimo aggiornamento documentale versionato.

### Avanzamento 2 gennaio 2027 — completamento candidato B1

- Tre agenti hanno lavorato su scope distinti e svolto review incrociata: [contratti DTO proposti](CONTRATTI_DTO.md), [query/indici e matrice accessi](QUERY_E_INDICI.md), e audit Firestore riproducibile con **39 scenari** A/B/meccanico/guest e fixture esclusivamente sintetiche. Il [documento B1 principale](CONTRATTI_DATI.md) collega evidenze e limiti.
- Verifica locale: `npm run audit:b1 --prefix tests/firestore-rules` **39/39**, suite regole `npm test --prefix tests/firestore-rules` **73/73**. L'audit distingue `permission-denied` da errori di indice/rete e richiede almeno una fixture restituita per le query funzionali autorizzate. Non asserisce come desiderati gli accessi troppo ampi attuali.
- Rilievi riprodotti: profili completi e veicoli leggibili da altri autenticati, ricerche email senza `limit` negate, query preventivi officina per solo `workshopId` negata, `invoice_templates` negati. Sono input per B2/B3/B5, non correzioni già applicate. L'emulatore non certifica gli indici in produzione; restano varianti legacy, dataset grandi e Storage per task dedicati.
- B1 è **In review** come inventario e contratto proposto. Per integrarlo servono PR, verifica CI e review sullo SHA pubblicato. A4 manuale resta separato; nessun deploy o migrazione reale.
