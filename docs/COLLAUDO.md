# Collaudo funzionale MyMechanic — fase 1

Questo documento accompagna il ramo `peppe/test-ready` e la PR di integrazione #26. Il team gestisce branch, verifiche automatiche e revisione del codice; al proprietario del progetto sono richiesti soltanto test funzionali dell'app.

## Avvio

Dal checkout locale del repository, con Node.js 22 (almeno 22.9.0) e npm 11.21.3:

```bash
git fetch origin
git switch peppe/test-ready
git pull --ff-only
npm ci
npx expo start --clear
```

Se il ramo non esiste ancora in locale, sostituire `git switch peppe/test-ready` con `git switch --track origin/peppe/test-ready`. Usare un checkout pulito (non sovrascrivere modifiche locali). Scegliere web, iOS o Android dal menu Expo. Per le funzionalità native usare una development build compatibile.

## Ambiente e dati

- Usare un ambiente di test, account dedicati e dati sintetici. Verificare che l'app sia collegata alla configurazione Firebase appropriata; l'avvio Expo da solo non seleziona un progetto demo.
- Non importare dati veri, modificare veicoli reali né avviare procedure di trasferimento reali durante il collaudo.
- Non eseguire deploy Firebase: i test delle regole sono automatizzati sull'emulatore, indipendentemente dal collaudo dell'app.

## Checklist

### Sessioni (proprietario e meccanico)

- [ ] Login proprietario, dashboard e veicoli: app navigabile senza schermata di caricamento permanente.
- [ ] Logout; login con un altro account di prova: nessun veicolo, cliente, fattura o spesa dell'account precedente rimane visibile.
- [ ] Logout e login con lo stesso account: i dati vengono ricaricati correttamente.
- [ ] Ripristino sessione dopo chiusura e riavvio app; tema e preferenze conservati.
- [ ] Login meccanico: dashboard, clienti, magazzino e prenotazioni accessibili; logout anche dalle sidebar mobile/web.
- [ ] Aggiornamento profilo, errore di accesso e annullamento senza crash o dati vecchi.

### Veicoli e spese

- [ ] Creazione veicolo di prova: un solo veicolo nuovo nell'elenco.
- [ ] Modifica marca, modello e anno: il veicolo mantiene lo stesso identificativo e i documenti collegati; targa in sola lettura. Nessun duplicato.
- [ ] Annullamento, valori non validi, salvataggio senza modifiche, accesso con un altro account e modifica simultanea: nessuna scrittura indesiderata.
- [ ] Registra una spesa di prova di 12,50 EUR; l'importo salvato e il totale devono essere 12,50 EUR, non 12 EUR.
- [ ] Aggiungi una seconda spesa di 0,10 EUR nella stessa categoria e periodo: il totale di queste due spese deve essere 12,60 EUR (in aggiunta a eventuali dati di prova precedenti).
- [ ] Ritorno alla schermata spese dopo salvataggio: lista aggiornata e filtro per veicolo corretto.
- [ ] Importi non validi, campi mancanti e doppio tap su salvataggio: niente registrazioni duplicate.
- [ ] Filtri mese/anno/tutto e veicolo, riepilogo categorie, lista/statistiche e stato vuoto; nessun dato simulato.
- [ ] Con due account dedicati, una spesa dell'account A non appare dopo il login dell'account B.

### Prenotazioni e interventi

- [ ] Con un veicolo attivo del proprietario A, crea una richiesta presso l’officina di prova; l’account B non deve poterla consultare o modificarla.
- [ ] L’officina associata può leggere e rispondere, proporre date e gestire le proprie richieste; il proprietario può accettare o rifiutare una proposta, annullare prima dei lavori e confermare il ritiro quando il veicolo è pronto.
- [ ] Verifica i messaggi, l’aggiornamento della lista e lo storico dopo logout/login. L’identificativo della richiesta e i collegamenti al veicolo/officina non devono cambiare.
- [ ] Ripeti con un veicolo inattivo o in trasferimento: non deve essere possibile creare una nuova richiesta. Usare soltanto dati sintetici.

### Navigazione e layout

- [ ] Web: larghezze indicative 375, 768, 1024 e 1440 px, zoom browser e tastiera.
- [ ] Mobile: iOS/Android, rotazione, tastiera, safe area, scroll, modalità chiara/scura.
- [ ] Schermate temporaneamente incomplete indicano disponibilità futura o non espongono azioni ingannevoli.
- [ ] Dashboard officina: fatture e prenotazioni esistenti consultabili; nessuna schermata fittizia presentata come dato reale.

## Come segnalare un problema

Per ogni anomalia bastano piattaforma, ruolo, schermata, azioni eseguite, risultato atteso e risultato effettivo. Screenshot o log sono facoltativi: oscurare email, targhe, nominativi e altri dati personali. Il team riproduce e corregge il problema.

L'esito dei test automatici non sostituisce questa checklist. Non effettuare merge su `main` o deployment prima del collaudo e della revisione delle successive modifiche.
