# Ambiente locale di collaudo

Questa configurazione usa Firebase Emulator Suite con project ID `demo-mymechanic`. Non usa la configurazione Firebase del progetto, non richiede credenziali reali e non effettua deploy. Inserire esclusivamente nomi, veicoli, email e file inventati; in Auth sono ammessi solo indirizzi `@example.invalid`.

## Web

1. Requisiti: Node.js 22 e npm 11.21.3.
2. Dalla root del repository installare le dipendenze:

   ```sh
   npm ci
   npm ci --prefix tests/firestore-rules
   ```

3. In un terminale avviare Auth, Firestore e Storage locali:

   ```sh
   npm run emulators:demo
   ```

   Il comando seleziona esplicitamente il project ID `demo-mymechanic` e carica `firebase.demo.json`; non usare `firebase emulators:start` senza questi argomenti. La UI Emulator resta su `http://127.0.0.1:4000`.

4. In un secondo terminale avviare l'app web:

   ```sh
   npm run start:demo -- --web
   ```

   Prima di aprire l'app si può verificare Auth, Firestore e Storage con un account temporaneo sintetico:

   ```sh
   npm run smoke:demo
   ```

   Lo smoke crea e poi elimina il proprio utente/documento/oggetto, usa solo gli endpoint loopback e non invia email.

   Per avviare e fermare gli emulatori automaticamente nello stesso processo:

   ```sh
   npm run smoke:demo:emulated
   ```

5. Prima di inserire dati verificare il banner **TEST LOCALE · solo dati sintetici**. Se il banner manca, chiudere la pagina e controllare il comando di avvio. Creare un account come `proprietario1@example.invalid`; il login, la registrazione e il reset password rifiutano email diverse prima di chiamare Auth.

Gli emulatori e l'app devono restare in esecuzione. Riavviare il processo emulatori azzera i dati non esportati. Auth usa persistenza solo in memoria e il login si azzera al riavvio dell'app. Firestore e Storage usano emulatori sul loopback; non configurare esportazioni o importazioni di dati reali.

## iOS Simulator e Android Emulator

Le directory native sono versionate e la variante demo ha identificativi diversi. Generare i progetti demo solo in una worktree separata: `expo prebuild --clean` riscrive i file nativi presenti nella worktree.

```sh
git worktree add -b local/demo-build ../mymecanich-demo <SHA_DEL_BRANCH_DI_COLLAUDO>
cd ../mymecanich-demo
npm ci
MYMECHANIC_TEST_MODE=1 EXPO_PUBLIC_MYMECHANIC_TEST_MODE=1 npx expo prebuild --clean
npm run emulators:demo
```

In un altro terminale, dalla stessa worktree, avviare il target desiderato:

```sh
MYMECHANIC_TEST_MODE=1 EXPO_PUBLIC_MYMECHANIC_TEST_MODE=1 npx expo run:ios
```

```sh
MYMECHANIC_TEST_MODE=1 EXPO_PUBLIC_MYMECHANIC_TEST_MODE=1 npx expo run:android
```

iOS Simulator usa `127.0.0.1`; Android Emulator usa l'indirizzo host `10.0.2.2`. Non usare Expo Go, un dispositivo fisico o un build client con configurazione di produzione. Questi target richiedono Xcode/Android SDK e non sono sostituiti dall'export web.

Per rimuovere la worktree demo dopo il collaudo:

```sh
cd <checkout-principale>
git worktree remove ../mymecanich-demo
git branch -D local/demo-build
```

## Barriere e limiti

- Il profilo demo usa un'app Firebase distinta, Auth in memoria e endpoint locali Auth/Firestore/Storage/Functions. Il progetto fake e l'allowlist dell'host interrompono l'avvio se la configurazione punta fuori dal loopback; non esiste fallback alla configurazione Firebase reale.
- La guardia demo blocca richieste JavaScript `fetch`, `XMLHttpRequest`, WebSocket, EventSource, `sendBeacon` e caricamenti `Image.src`/`setAttribute('src', ...)` verso URL esterni. Sul Web aggiunge anche una CSP locale che consente risorse e connessioni soltanto all'origine dell'app e agli host loopback; la modalità web si interrompe se l'app non è servita da localhost/loopback. Profili, immagini e caricamenti controllano inoltre gli input URI prima del probing o del fetch. La ricerca marche/modelli usa solo dati locali; notifiche push e analisi AI sono disabilitate; le email di trasferimento restano disattivate.
- Queste barriere non sono un firewall di sistema: non governano navigazione web esplicita o ogni SDK nativo. Le protezioni descritte limitano il runtime JavaScript e la build Web locale. Per il collaudo usare simulatori/emulatori e dati sintetici; non inserire credenziali o dati reali.
- Le regole `storage.demo.rules` sono permissive per utenti Auth sintetici e servono soltanto all'emulatore locale. Non copiarle nel progetto Firebase reale. Le regole Firestore dell'emulatore sono quelle versionate in `scripts/firebase.rules`, non una certificazione di sicurezza della produzione.
- Il Functions Emulator non viene avviato: il client demo punta comunque solo al loopback e l'analisi AI interrompe la richiesta prima della chiamata.
- La modalità demo non prova il comportamento dei servizi esterni o delle configurazioni di produzione.

## Controlli automatici

```sh
npm run typecheck
npm run lint
npm test
npm run smoke:demo:emulated
npm run build:web:demo
npm run test:browser:demo
```

Lo smoke browser richiede Chromium di Playwright (`npx playwright install chromium`), oltre alle dipendenze in `tests/firestore-rules`. Avvia da solo gli emulatori e l'app Web demo; verifica a 375 e 1280 px il banner, il form di accesso, il rifiuto di email non sintetiche, l'errore di rete offline e l'assenza di richieste esterne. Non sostituisce il collaudo funzionale manuale né le prove native.

Per testare le regole Firestore con il relativo emulator setup:

```sh
npm test --prefix tests/firestore-rules
```

La build web demo genera `dist-demo/`; non pubblicarla. Dopo l'avvio verificare almeno registrazione/login con `@example.invalid`, logout e nuovo login, letture/scritture Firestore, upload/download Storage, rifiuto di email/URI remoti e comportamento offline. Annotare browser o simulatore, viewport, ruolo, schermata e passaggi, senza screenshot o log contenenti dati personali.
