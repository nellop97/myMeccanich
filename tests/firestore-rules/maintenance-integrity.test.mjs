import { after, before, beforeEach, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { arrayUnion, doc, getDoc, runTransaction, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

const PROJECT_ID = 'demo-mymechanic-rules';
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
if (!emulatorHost || !/^127\.0\.0\.1:\d+$/.test(emulatorHost)) {
    throw new Error('Avvia i test con npm test: serve un emulatore Firestore su 127.0.0.1.');
}

const OWNER = { uid: 'owner', email: 'owner@example.test' };
const MECHANIC = { uid: 'mechanic', email: 'mechanic@example.test' };
const OTHER = { uid: 'other', email: 'other@example.test' };
const BUYER = { uid: 'buyer', email: 'buyer@example.test' };
const VEHICLE_ID = 'vehicle';
const BOOKING_ID = 'reservation';
const REPAIR_ID = 'booking_' + BOOKING_ID;
const CAR_ID = MECHANIC.uid + '_' + OWNER.uid + '_SYNTHETIC';
const MANUAL_ID = 'manual-record';
const WORKSHOP_ID = 'workshop-record';

const manualRecord = () => ({
    vehicleId: VEHICLE_ID,
    ownerId: OWNER.uid,
    type: 'tagliando',
    description: 'Intervento dichiarato dal proprietario',
    date: new Date('2026-01-01T10:00:00Z'),
    mileage: 10000,
    cost: 50,
    workshopName: 'Officina indicata manualmente',
    workshopId: MECHANIC.uid,
    mechanicName: 'Nome indicato manualmente',
    parts: [],
    documents: [],
    warranty: false,
    isVisible: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
});

// Forma dei dati scritti da InterventionService.completeIntervention.
const workshopRecord = () => ({
    vehicleId: VEHICLE_ID,
    ownerId: OWNER.uid,
    userId: OWNER.uid,
    bookingId: BOOKING_ID,
    date: new Date('2026-01-01T10:00:00Z'),
    type: 'tagliando',
    description: 'Intervento chiuso',
    mileage: 10000,
    cost: 122,
    subtotal: 100,
    vatRate: 22,
    vatAmount: 22,
    laborCost: 100,
    partsCost: 0,
    workshopId: MECHANIC.uid,
    workshopName: 'Officina sintetica',
    mechanicId: MECHANIC.uid,
    mechanicName: 'Meccanico sintetico',
    addedByType: 'mechanic',
    verifiedByWorkshop: true,
    parts: [],
    photos: [],
    notes: '',
    warranty: false,
    documents: [],
    isVisible: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
});

const booking = {
    id: BOOKING_ID,
    userId: OWNER.uid,
    userName: 'Proprietario',
    userEmail: OWNER.email,
    mechanicId: MECHANIC.uid,
    workshopId: MECHANIC.uid,
    workshopName: 'Officina sintetica',
    vehicleId: VEHICLE_ID,
    vehicleLicensePlate: 'SYNTHETIC',
    serviceName: 'Tagliando',
    problemDescription: '',
    currentMileage: 10000,
    status: 'pending',
};
const repair = {
    id: REPAIR_ID,
    bookingId: BOOKING_ID,
    description: 'Tagliando',
    scheduledDate: '2026-01-01',
    scheduledTime: '10:00',
    deliveryDate: '2026-01-01',
    totalCost: 0,
    laborCost: 0,
    estimatedHours: 0,
    status: 'pending',
    parts: [],
    mechanicId: MECHANIC.uid,
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z',
};
let env;
const database = person => person
    ? env.authenticatedContext(person.uid, { email: person.email }).firestore()
    : env.unauthenticatedContext().firestore();
const recordRef = (person, id) => doc(database(person), 'maintenance_records', id);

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
            setDoc(doc(db, 'users', OWNER.uid), { userType: 'user' }),
            setDoc(doc(db, 'users', MECHANIC.uid), { userType: 'mechanic' }),
            setDoc(doc(db, 'users', OTHER.uid), { userType: 'mechanic' }),
            setDoc(doc(db, 'users', BUYER.uid), { userType: 'user' }),
            // L'AddVehicleScreen può creare un veicolo con il solo ownerId.
            setDoc(doc(db, 'vehicles', VEHICLE_ID), { ownerId: OWNER.uid }),
            setDoc(doc(db, 'vehicles', 'foreign-vehicle'), { ownerId: OTHER.uid }),
            setDoc(doc(db, 'booking_requests', BOOKING_ID), booking),
            setDoc(doc(db, 'maintenance_records', MANUAL_ID), {
                ...manualRecord(),
                userId: OWNER.uid,
            }),
            setDoc(doc(db, 'maintenance_records', WORKSHOP_ID), workshopRecord()),
            setDoc(doc(db, 'inventory_items', 'stock-item'), {
                workshopId: MECHANIC.uid,
                name: 'Ricambio sintetico',
                quantityOnHand: 3,
                purchaseCost: 20,
            }),
        ]);
    });
});

after(async () => {
    await env?.cleanup();
});

// Riproduce l'ordine e i campi della transazione BookingService.acceptBooking
// (non esegue il codice React Native e non usa servizi esterni).
async function acceptBooking() {
    const db = database(MECHANIC);
    const bookingRef = doc(db, 'booking_requests', BOOKING_ID);
    const carRef = doc(db, 'workshopCars', CAR_ID);
    await runTransaction(db, async tx => {
        await tx.get(bookingRef);
        tx.set(carRef, {
            workshopId: MECHANIC.uid,
            mechanicId: MECHANIC.uid,
            ownerId: OWNER.uid,
            owner: 'Proprietario',
            ownerEmail: OWNER.email,
            ownerPhone: null,
            make: '',
            model: '',
            year: '',
            licensePlate: 'SYNTHETIC',
            mileage: 10000,
            entryDate: '2026-01-01T10:00:00.000Z',
            isActive: true,
            repairs: arrayUnion(repair),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        }, { merge: true });
        tx.update(bookingRef, {
            status: 'confirmed',
            selectedDate: new Date('2026-01-01T10:00:00Z'),
            interventionCarId: CAR_ID,
            interventionRepairId: REPAIR_ID,
            updatedAt: serverTimestamp(),
        });
    });
}

// Riproduce la scrittura dello storico e gli aggiornamenti collegati
// della transazione InterventionService.completeIntervention.
async function closeIntervention(person = MECHANIC, overrides = {}, includeStock = false) {
    const db = database(person);
    const carRef = doc(db, 'workshopCars', CAR_ID);
    const bookingRef = doc(db, 'booking_requests', BOOKING_ID);
    await runTransaction(db, async tx => {
        const car = await tx.get(carRef);
        await tx.get(bookingRef);
        const itemRef = doc(db, 'inventory_items', 'stock-item');
        const item = includeStock ? await tx.get(itemRef) : null;

        if (item) {
            // Stesse scritture effettuate da InventoryService.applyConsumptionInTransaction.
            tx.update(itemRef, { quantityOnHand: item.data().quantityOnHand - 1, updatedAt: serverTimestamp() });
            tx.set(doc(db, 'inventory_movements', REPAIR_ID + '_part'), {
                workshopId: MECHANIC.uid,
                itemId: item.id,
                itemName: item.data().name,
                type: 'consumption',
                quantity: -1,
                unitCost: item.data().purchaseCost,
                carId: CAR_ID,
                repairId: REPAIR_ID,
                licensePlate: 'SYNTHETIC',
                createdAt: serverTimestamp(),
                createdBy: MECHANIC.uid,
            });
        }
        tx.set(doc(db, 'maintenance_records', REPAIR_ID), { ...workshopRecord(), ...overrides });
        tx.update(carRef, {
            repairs: car.data().repairs.map(item => ({
                ...item,
                parts: [],
                laborCost: 100,
                subtotal: 100,
                vatAmount: 22,
                totalCost: 122,
                notes: '',
                photos: [],
                status: 'ready',
                completedAt: '2026-01-01T10:00:00.000Z',
                updatedAt: '2026-01-01T10:00:00.000Z',
            })),
            updatedAt: serverTimestamp(),
        });
        tx.update(bookingRef, {
            status: 'ready',
            actualCost: 122,
            maintenanceRecordId: REPAIR_ID,
            updatedAt: serverTimestamp(),
        });
    });
}

const manual = (data = {}, id = 'new-manual') =>
    setDoc(recordRef(OWNER, id), { ...manualRecord(), ...data });

test('il writer manuale può indicare il nome e il riferimento all’officina senza attestazione', async () => {
    await assertSucceeds(manual());
});
test('la forma legacy senza ownerId esplicito è ammessa solo per il proprietario del veicolo', async () => {
    const { ownerId, ...legacy } = manualRecord();
    await assertSucceeds(setDoc(recordRef(OWNER, 'legacy'), legacy));
});
test('il record manuale non può dichiararsi attestato', async () => {
    await assertFails(manual({ verifiedByWorkshop: true }));
});
test('il record manuale non può dichiarare un autore meccanico', async () => {
    await assertFails(manual({ addedByType: 'mechanic' }));
});
test('il record manuale non può collegare un mechanicId', async () => {
    await assertFails(manual({ mechanicId: MECHANIC.uid }));
});
test('il record manuale non può collegare un bookingId', async () => {
    await assertFails(manual({ bookingId: BOOKING_ID }));
});
test('gli identificativi riservati allo storico da prenotazione non sono usabili dal writer manuale', async () => {
    await assertFails(manual({}, REPAIR_ID));
});
test('un record manuale non può associare un veicolo altrui né un altro utente', async () => {
    await assertFails(manual({ vehicleId: 'foreign-vehicle' }));
    await assertFails(manual({ ownerId: OTHER.uid, userId: OWNER.uid }));
});
test('una modifica ordinaria a un record manuale rimane possibile', async () => {
    await assertSucceeds(updateDoc(recordRef(OWNER, MANUAL_ID), {
        description: 'Descrizione aggiornata',
        workshopId: OTHER.uid,
        updatedAt: serverTimestamp(),
    }));
});
test('una modifica manuale non cambia i marcatori di attestazione né i riferimenti identificativi', async () => {
    for (const change of [
        { verifiedByWorkshop: true },
        { bookingId: BOOKING_ID },
        { mechanicId: MECHANIC.uid },
        { addedByType: 'mechanic' },
        { vehicleId: 'foreign-vehicle' },
        { ownerId: OTHER.uid },
        { userId: OTHER.uid },
    ]) {
        await assertFails(updateDoc(recordRef(OWNER, MANUAL_ID), change));
    }
});
test('il proprietario mantiene la gestione della visibilità dei record attestati', async () => {
    await assertSucceeds(updateDoc(recordRef(OWNER, WORKSHOP_ID), {
        isVisible: false,
        updatedAt: serverTimestamp(),
    }));
    await assertFails(updateDoc(recordRef(OWNER, WORKSHOP_ID), { description: 'Modifica tecnica' }));
});
test('la transazione di conferma seguita dalla chiusura dell’intervento crea lo storico', async () => {
    await assertSucceeds(acceptBooking());
    await assertSucceeds(closeIntervention());
    const db = database(OWNER);
    const snapshot = await getDoc(doc(db, 'maintenance_records', REPAIR_ID));
    if (!snapshot.exists() || snapshot.data().verifiedByWorkshop !== true) {
        throw new Error('Manca il record attestato generato dalla chiusura.');
    }
});
test('la chiusura rimane possibile da prenotazione in corso', async () => {
    await assertSucceeds(acceptBooking());
    await assertSucceeds(updateDoc(doc(database(MECHANIC), 'booking_requests', BOOKING_ID), {
        status: 'in_progress',
        updatedAt: serverTimestamp(),
    }));
    await assertSucceeds(closeIntervention());
});
test('la chiusura con movimenti di magazzino nella stessa transazione rimane possibile', async () => {
    await assertSucceeds(acceptBooking());
    await assertSucceeds(closeIntervention(MECHANIC, {}, true));
    const item = await getDoc(doc(database(MECHANIC), 'inventory_items', 'stock-item'));
    if (item.data().quantityOnHand !== 2) throw new Error('Scarico magazzino non registrato.');
});
test('la prenotazione annullata non consente una nuova attestazione', async () => {
    await assertSucceeds(acceptBooking());
    await assertSucceeds(updateDoc(doc(database(MECHANIC), 'booking_requests', BOOKING_ID), { status: 'cancelled' }));
    await assertFails(closeIntervention());
});
test('la chiusura non può scrivere un record collegato ad un diverso veicolo', async () => {
    await assertSucceeds(acceptBooking());
    await assertFails(closeIntervention(MECHANIC, { vehicleId: 'foreign-vehicle' }));
});
test('un record attestato può essere creato solo nel flusso di chiusura collegato', async () => {
    await assertSucceeds(acceptBooking());
    await assertFails(setDoc(recordRef(MECHANIC, REPAIR_ID), workshopRecord()));
});
test('la firma dell’officina non può essere assegnata a un meccanico estraneo', async () => {
    await assertSucceeds(acceptBooking());
    await assertFails(setDoc(recordRef(OTHER, REPAIR_ID), {
        ...workshopRecord(), mechanicId: OTHER.uid, workshopId: OTHER.uid,
    }));
});
test('durante il trasferimento il destinatario può aggiornare i dati previsti dal servizio', async () => {
    await updateTransferFixture();
    await assertSucceeds(updateDoc(recordRef(BUYER, WORKSHOP_ID), {
        userId: BUYER.email,
        cost: null, laborCost: null, partsCost: null,
        mechanicName: null, mechanicPhone: null,
        updatedAt: serverTimestamp(),
    }));
});
test('il trasferimento mantiene la scrittura che non oscura i costi', async () => {
    await updateTransferFixture();
    await assertSucceeds(updateDoc(recordRef(BUYER, WORKSHOP_ID), {
        userId: BUYER.email,
        updatedAt: serverTimestamp(),
    }));
});
test('il meccanico mantiene la modifica dei dati senza cambiare l’identità del record attestato', async () => {
    await assertSucceeds(updateDoc(recordRef(MECHANIC, WORKSHOP_ID), { notes: 'Nota aggiuntiva' }));
    await assertFails(updateDoc(recordRef(MECHANIC, WORKSHOP_ID), { mechanicId: OTHER.uid }));
    await assertFails(updateDoc(recordRef(MECHANIC, WORKSHOP_ID), { workshopId: OTHER.uid }));
});
test('il trasferimento non può modificare i riferimenti e l’attestazione dello storico', async () => {
    await updateTransferFixture();
    await assertFails(updateDoc(recordRef(BUYER, WORKSHOP_ID), {
        userId: BUYER.email,
        verifiedByWorkshop: false,
        updatedAt: serverTimestamp(),
    }));
    await assertFails(updateDoc(recordRef(BUYER, WORKSHOP_ID), {
        userId: BUYER.email,
        vehicleId: 'foreign-vehicle',
        updatedAt: serverTimestamp(),
    }));
});

async function updateTransferFixture() {
    await env.withSecurityRulesDisabled(async context => {
        await updateDoc(doc(context.firestore(), 'vehicles', VEHICLE_ID), {
            transferPending: true,
            transferToEmail: BUYER.email,
        });
    });
}
