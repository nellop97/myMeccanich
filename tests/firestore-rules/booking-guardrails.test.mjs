import { after, before, beforeEach, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
    arrayUnion, collection, doc, getDoc, getDocs, limit, orderBy, query, runTransaction,
    serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore';

const PROJECT_ID = 'demo-mymechanic-rules';
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
if (!emulatorHost || !/^127\.0\.0\.1:\d+$/.test(emulatorHost)) {
    throw new Error('Avvia i test con npm test: serve un emulatore Firestore su 127.0.0.1.');
}

const OWNER = { uid: 'booking-owner', email: 'owner@example.test' };
const MECHANIC = { uid: 'booking-mechanic', email: 'mechanic@example.test' };
const OTHER = { uid: 'booking-other', email: 'other@example.test' };
const NON_MECHANIC = { uid: 'booking-user', email: 'user@example.test' };
const VEHICLE = 'vehicle-owned';
const WORKSHOP = 'workshop-document-id'; // non coincide con l'UID del meccanico
const BOOKING = 'booking-fixture';
const CAR = MECHANIC.uid + '_' + OWNER.uid + '_SYNTHETIC';
const REPAIR = 'booking_' + BOOKING;
const DATE = new Date('2027-01-03T10:00:00Z');

const initialBooking = id => ({
    // Forma createBookingRequest(BookingRequestScreen).
    id,
    userId: OWNER.uid, userName: 'Cliente sintetico', userEmail: OWNER.email,
    mechanicId: MECHANIC.uid, workshopId: WORKSHOP, workshopName: 'Officina sintetica',
    vehicleId: VEHICLE, vehicleLicensePlate: 'SYNTHETIC',
    vehicleMake: 'Marca', vehicleModel: 'Modello', vehicleYear: 2020, currentMileage: 10000,
    bookingType: 'custom', serviceName: 'Servizio personalizzato',
    problemDescription: 'Richiesta sintetica di manutenzione',
    urgencyLevel: 'medium', preferredDates: [DATE],
    status: 'pending', proposals: [], messages: [],
    notifications: { userNotified: false, mechanicNotified: false, readyNotificationSent: false },
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
});

const proposal = (person, id) => ({
    id, proposedBy: person === MECHANIC ? 'mechanic' : 'user', proposedDate: DATE,
    message: 'Data sintetica', createdAt: DATE, status: 'pending',
});
const message = (person, id) => ({
    id, senderId: person.uid, senderType: person === MECHANIC ? 'mechanic' : 'user',
    senderName: 'Partecipante sintetico', message: 'Messaggio sintetico',
    createdAt: DATE, isRead: false,
});
const repair = {
    id: REPAIR, bookingId: BOOKING, description: 'Intervento sintetico',
    scheduledDate: '2027-01-03', scheduledTime: '10:00', deliveryDate: '2027-01-03',
    totalCost: 0, laborCost: 0, estimatedHours: 0,
    status: 'pending', parts: [], mechanicId: MECHANIC.uid,
    createdAt: DATE.toISOString(), updatedAt: DATE.toISOString(),
};

let env;
const dbFor = person => person
    ? env.authenticatedContext(person.uid, { email: person.email }).firestore()
    : env.unauthenticatedContext().firestore();
const bookingRef = (person, id = BOOKING) => doc(dbFor(person), 'booking_requests', id);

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
            setDoc(doc(db, 'users', NON_MECHANIC.uid), { userType: 'user' }),
            setDoc(doc(db, 'vehicles', VEHICLE), { ownerId: OWNER.uid }),
            setDoc(doc(db, 'vehicles', 'vehicle-legacy'), { userId: OWNER.uid }),
            setDoc(doc(db, 'vehicles', 'vehicle-foreign'), { ownerId: OTHER.uid }),
            setDoc(doc(db, 'vehicles', 'vehicle-canonical'), { ownerId: OWNER.uid, userId: OTHER.uid }),
            setDoc(doc(db, 'vehicles', 'vehicle-stale-alias'), { ownerId: OTHER.uid, userId: OWNER.uid }),
            setDoc(doc(db, 'vehicles', 'vehicle-transferred-email'), { ownerId: OTHER.email, userId: OWNER.uid }),
            setDoc(doc(db, 'vehicles', 'vehicle-empty-owner'), { ownerId: '', userId: OWNER.uid }),
            setDoc(doc(db, 'vehicles', 'vehicle-null-owner'), { ownerId: null, userId: OWNER.uid }),
            setDoc(doc(db, 'vehicles', 'vehicle-pending-transfer'), { ownerId: OWNER.uid, transferPending: true }),
            setDoc(doc(db, 'vehicles', 'vehicle-inactive'), { ownerId: OWNER.uid, isActive: false }),
            setDoc(doc(db, 'workshops', WORKSHOP), { ownerId: MECHANIC.uid, isActive: true }),
            setDoc(doc(db, 'workshops', 'workshop-non-mechanic'), { ownerId: NON_MECHANIC.uid }),
            setDoc(doc(db, 'booking_requests', BOOKING), initialBooking(BOOKING)),
            // Vecchia fixture: collisione fra ID officina e un altro account.
            setDoc(doc(db, 'booking_requests', 'legacy-workshop-id'), {
                ...initialBooking('legacy-workshop-id'), workshopId: OTHER.uid,
            }),
            // Vecchia fixture: assegnatario privo di ruolo officina.
            setDoc(doc(db, 'booking_requests', 'legacy-no-role'), {
                ...initialBooking('legacy-no-role'), mechanicId: NON_MECHANIC.uid,
            }),
        ]);
    });
});
after(async () => {
    await env?.cleanup();
});

const create = (overrides = {}, person = OWNER, id = 'new-booking') =>
    setDoc(bookingRef(person, id), { ...initialBooking(id), ...overrides });
const update = (person, fields, id = BOOKING) =>
    updateDoc(bookingRef(person, id), { ...fields, updatedAt: serverTimestamp() });

async function seedState(status, fields = {}) {
    await env.withSecurityRulesDisabled(async context => {
        await updateDoc(doc(context.firestore(), 'booking_requests', BOOKING), { status, ...fields });
    });
}

async function offerDate() {
    await update(MECHANIC, { status: 'date_proposed', proposals: [proposal(MECHANIC, 'offer')] });
}

// Scritture reali del flusso BookingService.acceptBooking / acceptProposal:
// prima lettura booking, poi merge workshopCars e collegamento nella transazione.
async function confirmWithCar(person, proposals) {
    const db = dbFor(person);
    const ref = doc(db, 'booking_requests', BOOKING);
    const car = doc(db, 'workshopCars', CAR);
    await runTransaction(db, async tx => {
        await tx.get(ref);
        tx.set(car, {
            workshopId: MECHANIC.uid, mechanicId: MECHANIC.uid, ownerId: OWNER.uid,
            owner: 'Cliente sintetico', ownerEmail: OWNER.email, ownerPhone: null,
            make: 'Marca', model: 'Modello', year: '2020', licensePlate: 'SYNTHETIC',
            mileage: 10000, entryDate: DATE.toISOString(), isActive: true,
            repairs: arrayUnion(repair), createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        }, { merge: true });
        tx.update(ref, {
            ...(proposals ? { proposals } : {}),
            status: 'confirmed', selectedDate: DATE,
            interventionCarId: CAR, interventionRepairId: REPAIR, updatedAt: serverTimestamp(),
        });
    });
}

async function setWorkStatus(person, status) {
    const db = dbFor(person);
    const ref = doc(db, 'booking_requests', BOOKING);
    await runTransaction(db, async tx => {
        const booking = await tx.get(ref);
        const carRef = booking.data().interventionCarId
            ? doc(db, 'workshopCars', booking.data().interventionCarId) : null;
        const car = carRef ? await tx.get(carRef) : null;
        if (car?.exists()) {
            tx.update(carRef, {
                repairs: car.data().repairs.map(item => item.id === REPAIR
                    ? { ...item, status, updatedAt: DATE.toISOString() } : item),
                updatedAt: serverTimestamp(),
            });
        }
        tx.update(ref, {
            status, ...(status === 'completed' ? { completedAt: serverTimestamp() } : {}),
            updatedAt: serverTimestamp(),
        });
    });
}

test('la richiesta reale è creabile dal proprietario, con officina dal distinto ID', async () => {
    await assertSucceeds(create());
});
test('rimane compatibile il veicolo legacy con userId', async () => {
    await assertSucceeds(create({ vehicleId: 'vehicle-legacy' }));
    await assertSucceeds(create({ vehicleId: 'vehicle-empty-owner' }, OWNER, 'legacy-empty'));
    await assertSucceeds(create({ vehicleId: 'vehicle-null-owner' }, OWNER, 'legacy-null'));
});
test('l’ownerId canonico prevale sull’alias userId di un veicolo', async () => {
    await assertSucceeds(create({ vehicleId: 'vehicle-canonical' }));
    await assertFails(create({ vehicleId: 'vehicle-stale-alias' }, OWNER, 'stale-alias'));
    await assertFails(create({ vehicleId: 'vehicle-transferred-email' }, OWNER, 'transferred-email'));
});
test('la richiesta non può essere creata durante il trasferimento', async () => {
    await assertFails(create({ vehicleId: 'vehicle-pending-transfer' }));
});
test('la richiesta non può essere creata per un veicolo inattivo', async () => {
    await assertFails(create({ vehicleId: 'vehicle-inactive' }));
});
test('la creazione richiede veicolo esistente del richiedente', async () => {
    await assertFails(create({ vehicleId: 'vehicle-foreign' }));
    await assertFails(create({ vehicleId: 'vehicle-missing' }));
});
test('la creazione richiede l’officina e il suo meccanico effettivo', async () => {
    await assertFails(create({ workshopId: 'workshop-missing' }));
    await assertFails(create({ mechanicId: OTHER.uid }));
    await assertFails(create({ workshopId: 'workshop-non-mechanic', mechanicId: NON_MECHANIC.uid }));
});
test('la nuova richiesta deve essere pendente e priva di dati di chiusura', async () => {
    await assertFails(create({ status: 'ready' }));
    await assertFails(create({ actualCost: 10 }));
    await assertFails(create({ invoiceId: 'invoice' }));
    await assertFails(create({ maintenanceRecordId: 'record' }));
    await assertFails(create({ interventionCarId: CAR }));
    await assertFails(create({ messages: [message(MECHANIC, 'fake')] }));
    await assertFails(create({ proposals: [proposal(MECHANIC, 'fake')] }));
    await assertFails(create({ id: 'foreign-id' }));
});
test('l’utente anonimo o estraneo non può creare a nome del cliente', async () => {
    await assertFails(create({}, null));
    await assertFails(create({}, OTHER));
});
test('query cliente e query officina del servizio rimangono consentite', async () => {
    const customer = dbFor(OWNER);
    const mechanic = dbFor(MECHANIC);
    await assertSucceeds(getDocs(query(collection(customer, 'booking_requests'),
        where('userId', '==', OWNER.uid), limit(100))));
    await assertSucceeds(getDocs(query(collection(mechanic, 'booking_requests'),
        where('workshopId', '==', WORKSHOP), where('mechanicId', '==', MECHANIC.uid),
        orderBy('createdAt', 'desc'), limit(50))));
    await assertSucceeds(getDocs(query(collection(mechanic, 'booking_requests'),
        where('mechanicId', '==', MECHANIC.uid), where('status', 'in', ['pending', 'quote_requested', 'date_proposed']),
        limit(100))));
});
test('l’accesso è limitato ai partecipanti, non al solo ID officina', async () => {
    await assertSucceeds(getDoc(bookingRef(OWNER)));
    await assertSucceeds(getDoc(bookingRef(MECHANIC)));
    await assertFails(getDoc(bookingRef(OTHER)));
    await assertFails(getDoc(bookingRef(OTHER, 'legacy-workshop-id')));
    await assertFails(getDoc(bookingRef(null)));
});
test('l’identità della prenotazione non può essere riscritta da cliente o meccanico', async () => {
    for (const person of [OWNER, MECHANIC]) {
        for (const fields of [
            { id: 'foreign-id' }, { userId: OTHER.uid }, { mechanicId: OTHER.uid },
            { workshopId: OTHER.uid }, { vehicleId: 'vehicle-foreign' },
        ]) {
            await assertFails(update(person, fields));
        }
    }
});
test('un assegnatario legacy non meccanico non può scrivere come officina', async () => {
    await assertFails(update(NON_MECHANIC, { mechanicNotes: 'Nota' }, 'legacy-no-role'));
});
test('conversazione: aggiunta dei due partecipanti e marcatura come lette', async () => {
    const first = message(OWNER, 'msg-user');
    const second = message(MECHANIC, 'msg-mechanic');
    await assertSucceeds(update(OWNER, { messages: [first] }));
    await assertSucceeds(update(MECHANIC, { messages: [{ ...first, isRead: true }] }));
    await assertSucceeds(update(MECHANIC, { messages: [{ ...first, isRead: true }, second] }));
    await assertSucceeds(update(OWNER, { messages: [{ ...first, isRead: true }, { ...second, isRead: true }] }));
});
test('l’aggiunta di un messaggio è attribuita al suo attore', async () => {
    await assertFails(update(OWNER, { messages: [message(MECHANIC, 'msg-1')] }));
    await assertFails(update(MECHANIC, { messages: [message(OWNER, 'msg-2')] }));
    await assertFails(update(OWNER, {
        messages: [{ ...message(OWNER, 'msg-3'), senderType: 'mechanic' }],
    }));
});
test('la proposta officina e la controproposta cliente rimangono possibili', async () => {
    await assertSucceeds(offerDate());
    await assertSucceeds(update(OWNER, {
        proposals: [{ ...proposal(MECHANIC, 'offer'), status: 'counter_proposed' }, proposal(OWNER, 'counter')],
    }));
});
test('la conferma diretta del meccanico crea l’intervento', async () => {
    await assertSucceeds(confirmWithCar(MECHANIC));
});
test('il cliente può accettare una proposta nella transazione prevista', async () => {
    await assertSucceeds(offerDate());
    await assertSucceeds(confirmWithCar(OWNER, [{ ...proposal(MECHANIC, 'offer'), status: 'accepted' }]));
    await assertSucceeds(getDoc(bookingRef(OWNER)));
});
test('il cliente non può collegare un intervento senza riferimenti validi', async () => {
    await assertSucceeds(offerDate());
    await assertFails(update(OWNER, {
        status: 'confirmed', selectedDate: DATE,
        interventionCarId: 'missing-car', interventionRepairId: REPAIR,
    }));
});
test('il collegamento cliente richiede la scrittura contestuale dell’auto in officina', async () => {
    await assertSucceeds(offerDate());
    await env.withSecurityRulesDisabled(async context => {
        await setDoc(doc(context.firestore(), 'workshopCars', CAR), {
            ownerId: OWNER.uid, mechanicId: MECHANIC.uid, workshopId: MECHANIC.uid,
            updatedAt: DATE,
        });
    });
    await assertFails(update(OWNER, {
        status: 'confirmed', selectedDate: DATE, interventionCarId: CAR, interventionRepairId: REPAIR,
    }));
});
test('il meccanico può confermare una controproposta ricevuta', async () => {
    await assertSucceeds(offerDate());
    await assertSucceeds(update(OWNER, {
        proposals: [{ ...proposal(MECHANIC, 'offer'), status: 'counter_proposed' }, proposal(OWNER, 'counter')],
    }));
    await assertSucceeds(confirmWithCar(MECHANIC, [
        { ...proposal(MECHANIC, 'offer'), status: 'rejected' },
        { ...proposal(OWNER, 'counter'), status: 'accepted' },
    ]));
});
test('il backfill degli interventi confermati senza collegamento resta consentito', async () => {
    const date = DATE;
    await seedState('confirmed', { selectedDate: date });
    await assertSucceeds(confirmWithCar(MECHANIC));
});
test('il cliente può rifiutare una proposta', async () => {
    await assertSucceeds(offerDate());
    await assertSucceeds(update(OWNER, {
        proposals: [{ ...proposal(MECHANIC, 'offer'), status: 'rejected' }], status: 'pending',
    }));
});
test('il cliente può approvare o rifiutare il preventivo nel contratto corrente', async () => {
    await seedState('quote_sent');
    await assertSucceeds(update(OWNER, { status: 'confirmed', quoteStatus: 'approved' }));
    await seedState('quote_requested');
    await assertSucceeds(update(OWNER, { status: 'pending', quoteStatus: 'rejected' }));
    await seedState('quote_requested');
    await assertSucceeds(update(OWNER, { status: 'confirmed', quoteStatus: 'approved' }));
});
test('una decisione del preventivo rispetta la coppia di stato prevista dal writer', async () => {
    await seedState('quote_sent');
    await assertFails(update(OWNER, { quoteStatus: 'approved' }));
    await assertFails(update(OWNER, { status: 'confirmed', quoteStatus: 'rejected' }));
});
test('il rifiuto della richiesta da parte del meccanico resta possibile', async () => {
    await assertSucceeds(update(MECHANIC, { status: 'rejected', mechanicNotes: 'Nota' }));
});
test('il cliente può annullare una prenotazione ancora in trattativa', async () => {
    await assertSucceeds(setWorkStatus(OWNER, 'cancelled'));
});
test('l’annullamento dopo conferma aggiorna anche l’intervento', async () => {
    await assertSucceeds(confirmWithCar(MECHANIC));
    await assertSucceeds(setWorkStatus(OWNER, 'cancelled'));
});
test('il cliente non può cambiare stato di lavori o esito economico', async () => {
    for (const fields of [
        { status: 'in_progress' }, { status: 'ready' }, { status: 'rejected' },
        { status: 'completed', completedAt: serverTimestamp() }, { actualCost: 99 },
        { invoiceId: 'invoice' }, { maintenanceRecordId: 'record' }, { mechanicNotes: 'Nota' },
    ]) {
        await assertFails(update(OWNER, fields));
    }
});
test('il meccanico può iniziare e dichiarare pronto il lavoro', async () => {
    await assertSucceeds(confirmWithCar(MECHANIC));
    await assertSucceeds(setWorkStatus(MECHANIC, 'in_progress'));
    // La suite maintenance-integrity verifica la stessa scrittura all’interno
    // della transazione completa con storico e magazzino.
    await assertSucceeds(update(MECHANIC, {
        status: 'ready', actualCost: 122, maintenanceRecordId: 'record',
    }));
    await assertSucceeds(update(MECHANIC, { invoiceId: 'invoice' }));
});
test('il cliente può dichiarare il ritiro solo dopo auto pronta', async () => {
    await assertSucceeds(confirmWithCar(MECHANIC));
    await seedState('ready');
    await assertSucceeds(setWorkStatus(OWNER, 'completed'));
});
test('anche il meccanico può registrare il ritiro previsto', async () => {
    await assertSucceeds(confirmWithCar(MECHANIC));
    await seedState('ready');
    await assertSucceeds(setWorkStatus(MECHANIC, 'completed'));
});
test('il cliente può aggiornare i flag di notifica senza modificare il lavoro', async () => {
    await assertSucceeds(update(OWNER, {
        notifications: { userNotified: true, mechanicNotified: false, readyNotificationSent: false },
    }));
});
