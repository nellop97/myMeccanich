import { after, before, beforeEach, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';

const PROJECT_ID = 'demo-mymechanic-rules';
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
// Do not run these synthetic tests unless an explicitly local emulator is available.
if (!emulatorHost || !/^127\.0\.0\.1:\d+$/.test(emulatorHost)) {
    throw new Error('Avvia i test con npm test: serve un emulatore Firestore su 127.0.0.1.');
}

const SELLER = { uid: 'seller', email: 'seller@example.test' };
const BUYER = { uid: 'buyer', email: 'buyer@example.test' };
const OTHER = { uid: 'other', email: 'other@example.test' };

const existingVehicle = {
    userId: SELLER.uid,
    ownerId: SELLER.uid,
    ownerName: 'Venditore',
    make: 'Marca',
    model: 'Modello',
    transferPending: true,
    transferToEmail: BUYER.email,
    maintenanceCount: 2,
    documentsCount: 1,
    lastMaintenanceDate: '2026-01-01',
    images: ['synthetic-photo'],
    mainImageUrl: 'synthetic-photo',
};

const cancellation = () => ({
    transferPending: false,
    transferToEmail: null,
    updatedAt: serverTimestamp(),
});

// Field shape emitted by TransferService.transferVehicleData, including optional resets.
const completion = () => ({
    ...cancellation(),
    ownerId: BUYER.email,
    ownerName: 'Acquirente',
    maintenanceCount: 0,
    lastMaintenanceDate: null,
    documentsCount: 0,
    images: [],
    mainImageUrl: null,
});

let env;
const vehicleRef = (person, id = 'pending') => {
    const context = person
        ? env.authenticatedContext(person.uid, { email: person.email })
        : env.unauthenticatedContext();
    return doc(context.firestore(), 'vehicles', id);
};

before(async () => {
    env = await initializeTestEnvironment({
        projectId: PROJECT_ID,
        firestore: {
            host: '127.0.0.1',
            port: Number(emulatorHost.split(':')[1]),
            rules: await readFile(new URL('../../scripts/firebase.rules', import.meta.url), 'utf8'),
        },
    });
});

beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async context => {
        const db = context.firestore();
        await Promise.all([
            setDoc(doc(db, 'vehicles', 'pending'), existingVehicle),
            setDoc(doc(db, 'vehicles', 'not-pending'), {
                ...existingVehicle,
                transferPending: false,
                transferToEmail: null,
            }),
            setDoc(doc(db, 'vehicles', 'no-recipient'), {
                ...existingVehicle,
                transferToEmail: null,
            }),
        ]);
    });
});

after(async () => {
    await env?.cleanup();
});

test('il destinatario può completare il flusso attuale con i soli campi previsti', async () => {
    await assertSucceeds(updateDoc(vehicleRef(BUYER), completion()));
});

test('il destinatario può annullare il trasferimento senza cambiare proprietà', async () => {
    await assertSucceeds(updateDoc(vehicleRef(BUYER), cancellation()));
});

test('il venditore mantiene la normale modifica del veicolo', async () => {
    await assertSucceeds(updateDoc(vehicleRef(SELLER), { model: 'Altro modello' }));
});

test('il venditore può annullare il trasferimento', async () => {
    await assertSucceeds(updateDoc(vehicleRef(SELLER), cancellation()));
});

test('un altro utente non può completare il trasferimento', async () => {
    await assertFails(updateDoc(vehicleRef(OTHER), completion()));
});

test('un altro utente non può annullare il trasferimento', async () => {
    await assertFails(updateDoc(vehicleRef(OTHER), cancellation()));
});

test('il destinatario non può assegnare la proprietà a terzi', async () => {
    await assertFails(updateDoc(vehicleRef(BUYER), { ...completion(), ownerId: OTHER.email }));
});

test('il destinatario non può cambiare i dati tecnici durante il completamento', async () => {
    await assertFails(updateDoc(vehicleRef(BUYER), { ...completion(), model: 'Alterato' }));
});

test('il destinatario non può alterare i dati durante l’annullamento', async () => {
    await assertFails(updateDoc(vehicleRef(BUYER), { ...cancellation(), userId: BUYER.uid }));
});

test('il destinatario non può completare se il veicolo non è in trasferimento', async () => {
    await assertFails(updateDoc(vehicleRef(BUYER, 'not-pending'), completion()));
});

test('un destinatario mancante non può dare accesso alla modifica', async () => {
    await assertFails(updateDoc(vehicleRef(BUYER, 'no-recipient'), completion()));
});

test('l’utente anonimo non può completare un trasferimento', async () => {
    await assertFails(updateDoc(vehicleRef(null), completion()));
});

test('la ricerca veicoli autenticata rimane invariata in questa patch', async () => {
    await assertSucceeds(getDoc(vehicleRef(OTHER)));
});

test('il destinatario può completare senza azzerare dati quando vengono trasferiti tutti', async () => {
    await assertSucceeds(updateDoc(vehicleRef(BUYER), {
        ...cancellation(),
        ownerId: BUYER.email,
        ownerName: 'Acquirente',
    }));
});

test('il completamento deve rimuovere il destinatario pendente', async () => {
    await assertFails(updateDoc(vehicleRef(BUYER), { ...completion(), transferToEmail: BUYER.email }));
});

test('il completamento può azzerare il contatore ma non inserire un valore arbitrario', async () => {
    await assertFails(updateDoc(vehicleRef(BUYER), { ...completion(), maintenanceCount: 123 }));
});

test('il destinatario non può sostituire le foto con dati estranei durante il trasferimento', async () => {
    await assertFails(updateDoc(vehicleRef(BUYER), { ...completion(), images: ['other-photo'] }));
});

test('un utente autenticato senza email non può completare un trasferimento', async () => {
    const context = env.authenticatedContext('without-email');
    await assertFails(updateDoc(doc(context.firestore(), 'vehicles', 'pending'), completion()));
});
