# MyMechanic

Applicazione multipiattaforma per la gestione dei veicoli, delle manutenzioni e del lavoro in officina.
Condivide il codice React Native/Expo tra iOS, Android e web; Firebase gestisce autenticazione, Firestore e Storage.

## Avvio in sviluppo

Prerequisiti: Node.js 22 (almeno 22.9.0), npm 11.21.3. Usare la stessa versione di npm della CI per garantire la compatibilità del lockfile. Per le build native servono Android Studio e/o Xcode (iOS su macOS).

```bash
npm install --global npm@11.21.3
npm ci
npm start
```

Per una piattaforma specifica:

```bash
npx expo start --web
npm run android
npm run ios
```

Per le funzioni native si usa una development build compatibile con le dipendenze del progetto.

## Struttura

- `index.js` / `App.mobile.tsx` — avvio iOS e Android.
- `index.web.js` / `App.web.tsx` — avvio web.
- `src/navigation/` — navigazione e accesso alle aree proprietario/meccanico.
- `src/screens/user/` e `src/screens/mechanic/` — schermate per ruolo.
- `src/components/`, `src/contexts/` — componenti e temi condivisi.
- `src/hooks/`, `src/store/`, `src/services/`, `src/types/` — logica, stato, accesso dati e contratti.
- `scripts/firebase.rules` e `firestore.indexes.json` — regole e indici Firestore.
- `functions/` — Cloud Functions con dipendenze e build separate.

La navigazione usa React Navigation, non Expo Router.

## Controlli di qualità

```bash
npm run typecheck
npm run lint
npm test
npm run build:web
```

Il typecheck e il lint verificano il codice dell'app, inclusi gli entry point mobile e web; il lint include anche i test. Gli avvisi ESLint preesistenti non bloccano questa prima baseline, mentre gli errori fanno fallire il controllo.

I test unitari iniziali verificano i calcoli economici degli interventi, il calendario e le statistiche delle fatture. Usano il test runner integrato in Node.js 22, senza dipendenze aggiuntive.

GitHub Actions esegue questi controlli e compila il bundle web nelle pull request. L'export è locale in `dist/`, non effettua alcuna pubblicazione. La CI non avvia l'app, non richiede credenziali Firebase e non pubblica o modifica dati. I test su dispositivi reali, i test di integrazione e i controlli delle Cloud Functions non fanno ancora parte di questo workflow.

Per una verifica manuale multipiattaforma, provare almeno login/logout, navigazione proprietario/officina, temi chiaro/scuro, ridimensionamento web (375, 768, 1024 e 1440 px), rotazione mobile e navigazione tramite tastiera.

## Firebase e script amministrativi

Il progetto contiene configurazioni e strumenti amministrativi separati dall'app. Non aggiungere nel repository credenziali private o chiavi di servizio.

`tsconfig.app.json` verifica solo l'app: gli script in `scripts/` e il progetto `functions/` richiedono un ambiente di verifica dedicato e non sono lanciati dalla CI.

Per maggiori informazioni: [configurazione Firestore](FIRESTORE_SETUP.md) e [regole Firebase](FIREBASE_RULES_DEPLOY.md).
Prima di qualsiasi migrazione, deploy o test che accede ai servizi Firebase, verificare esplicitamente l'ambiente di destinazione e usare un ambiente di test, non la produzione.
