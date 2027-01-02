/**
 * B1 read-only access/query audit against synthetic emulator fixtures.
 * The observed broad access is reported, not asserted as desired behaviour.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection, doc, getDoc, getDocs, limit, orderBy, query, setDoc, where,
} from 'firebase/firestore';

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host || !/^127\.0\.0\.1:\d+$/.test(host)) {
  throw new Error('B1 audit requires a Firestore emulator on 127.0.0.1.');
}

const people = {
  ownerA: { uid: 'b1-owner-a', email: 'owner-a@example.invalid' },
  ownerB: { uid: 'b1-owner-b', email: 'owner-b@example.invalid' },
  mechanic: { uid: 'b1-mechanic', email: 'mechanic@example.invalid' },
};

const env = await initializeTestEnvironment({
  projectId: 'demo-mymechanic-rules',
  firestore: {
    host: '127.0.0.1',
    port: Number(host.split(':')[1]),
    rules: await readFile(new URL('../../scripts/firebase.rules', import.meta.url), 'utf8'),
  },
});

const dbFor = person => person
  ? env.authenticatedContext(person.uid, { email: person.email }).firestore()
  : env.unauthenticatedContext().firestore();
const rows = [];

async function observe(label, read, expected, inspectPrivate = false) {
  let row;
  try {
    const result = await read();
    row = { label, allowed: true, count: result.size ?? (result.exists() ? 1 : 0) };
    if (inspectPrivate) {
      const documents = result.docs ?? (result.exists() ? [result] : []);
      row.privateFieldExposed = documents.some(item =>
        Object.hasOwn(item.data(), 'privatePhone'));
    }
  } catch (error) {
    if (error.code !== 'permission-denied') throw error;
    row = { label, allowed: false, code: error.code ?? 'unknown' };
  }
  rows.push(row);
  if (expected !== undefined) {
    assert.equal(row.allowed, expected, `${label}: unexpected query result (${JSON.stringify(row)})`);
    if (!expected) assert.equal(row.code, 'permission-denied', `${label}: query failed for another reason`);
    if (expected) assert.ok(row.count > 0, `${label}: authorized query returned no matching fixture`);
  }
  return row;
}

try {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await Promise.all([
      setDoc(doc(db, 'users', people.ownerA.uid), {
        userType: 'user', firstName: 'Ada', email: people.ownerA.email,
        privatePhone: '0000000000',
      }),
      setDoc(doc(db, 'users', people.ownerB.uid), {
        userType: 'user', firstName: 'Bea', email: people.ownerB.email,
        privatePhone: '1111111111',
      }),
      setDoc(doc(db, 'users', people.mechanic.uid), {
        userType: 'mechanic', firstName: 'Mec', email: people.mechanic.email,
      }),
      setDoc(doc(db, 'vehicles', 'b1-car-a'), {
        ownerId: people.ownerA.uid, userId: people.ownerA.uid,
        licensePlate: 'SYNTHETIC-A',
      }),
      setDoc(doc(db, 'workshops', 'b1-workshop'), {
        ownerId: people.mechanic.uid, isActive: true, rating: 4.5,
        address: { city: 'Citta Sintetica', province: 'XX' },
      }),
      setDoc(doc(db, 'booking_requests', 'b1-booking'), {
        userId: people.ownerA.uid, mechanicId: people.mechanic.uid,
        workshopId: 'b1-workshop', vehicleId: 'b1-car-a',
        status: 'pending', createdAt: new Date('2027-01-01T10:00:00Z'),
      }),
      setDoc(doc(db, 'quotes', 'b1-quote'), {
        userId: people.ownerA.uid, mechanicId: people.mechanic.uid,
        workshopId: 'b1-workshop', bookingRequestId: 'b1-booking',
        vehicleId: 'b1-car-a', status: 'pending',
        createdAt: new Date('2027-01-01T10:00:00Z'),
      }),
      setDoc(doc(db, 'maintenance_records', 'b1-maintenance'), {
        vehicleId: 'b1-car-a', userId: people.ownerA.uid,
        ownerId: people.ownerA.uid, isVisible: true,
        date: new Date('2027-01-01T10:00:00Z'),
      }),
      setDoc(doc(db, 'reminders', 'b1-reminder'), {
        userId: people.ownerA.uid, vehicleId: 'b1-car-a',
        isActive: true, isCompleted: false,
        dueDate: new Date('2027-02-01T10:00:00Z'),
      }),
      setDoc(doc(db, 'expenses', 'b1-expense'), {
        userId: people.ownerA.uid, vehicleId: 'b1-car-a',
        amount: 12.34,
      }),
      setDoc(doc(db, 'invoices', 'b1-invoice'), {
        workshopId: people.mechanic.uid, mechanicId: people.mechanic.uid,
        customerId: people.ownerA.uid, issueDate: '2027-01-01',
        number: 'SYNTHETIC-1', totalAmount: 12.34,
      }),
      setDoc(doc(db, 'inventory_items', 'b1-item'), {
        workshopId: people.mechanic.uid, name: 'Ricambio sintetico',
      }),
      setDoc(doc(db, 'inventory_movements', 'b1-movement'), {
        workshopId: people.mechanic.uid, itemId: 'b1-item',
        type: 'load', quantity: 1,
      }),
      setDoc(doc(db, 'invoice_templates', 'b1-template'), {
        workshopId: people.mechanic.uid, name: 'Template sintetico',
      }),
    ]);
  });

  const A = dbFor(people.ownerA);
  const B = dbFor(people.ownerB);
  const M = dbFor(people.mechanic);
  const G = dbFor(null);

  await observe('owner reads own users document', () => getDoc(doc(A, 'users', people.ownerA.uid)), true);
  await observe('other owner reads users document', () => getDoc(doc(B, 'users', people.ownerA.uid)), false);
  await observe('mechanic reads other users document [B2 privacy risk]', () => getDoc(doc(M, 'users', people.ownerA.uid)), undefined, true);
  await observe('owner lists users by type/name with limit 20 [B2 privacy risk]', () =>
    getDocs(query(collection(A, 'users'), where('userType', '==', 'user'), orderBy('firstName'), limit(20))), undefined, true);
  await observe('other owner lists users by email prefix with limit 20 [B2 privacy risk]', () =>
    getDocs(query(collection(B, 'users'), where('userType', '==', 'user'),
      where('email', '>=', 'owner-'), where('email', '<=', 'owner-\uf8ff'), limit(20))), undefined, true);
  await observe('exact email lookup without limit (ProfileService/QuickAddCustomerModal)', () =>
    getDocs(query(collection(M, 'users'), where('email', '==', people.ownerA.email))), false);
  await observe('guest lists users', () => getDocs(query(collection(G, 'users'), limit(20))), false);

  await observe('owner reads own vehicle', () => getDoc(doc(A, 'vehicles', 'b1-car-a')), true);
  await observe('other owner reads vehicle [B2 privacy risk]', () => getDoc(doc(B, 'vehicles', 'b1-car-a')));
  await observe('guest reads vehicle', () => getDoc(doc(G, 'vehicles', 'b1-car-a')), false);

  await observe('owner queries own booking', () => getDocs(query(
    collection(A, 'booking_requests'), where('userId', '==', people.ownerA.uid), limit(100))), true);
  await observe('other owner queries booking of A', () => getDocs(query(
    collection(B, 'booking_requests'), where('userId', '==', people.ownerA.uid), limit(100))), false);
  await observe('mechanic queries workshop booking', () => getDocs(query(
    collection(M, 'booking_requests'), where('workshopId', '==', 'b1-workshop'),
    where('mechanicId', '==', people.mechanic.uid), orderBy('createdAt', 'desc'), limit(100))), true);
  await observe('guest queries bookings', () => getDocs(query(
    collection(G, 'booking_requests'), where('userId', '==', people.ownerA.uid), limit(100))), false);
  await observe('owner queries booking by userId and status', () => getDocs(query(
    collection(A, 'booking_requests'), where('userId', '==', people.ownerA.uid),
    where('status', 'in', ['pending']), limit(100))), true);
  await observe('mechanic queries booking by workshop/mechanic/status', () => getDocs(query(
    collection(M, 'booking_requests'), where('workshopId', '==', 'b1-workshop'),
    where('mechanicId', '==', people.mechanic.uid), where('status', 'in', ['pending']),
    orderBy('createdAt', 'desc'), limit(100))), true);

  await observe('owner queries own quotes by userId', () => getDocs(query(
    collection(A, 'quotes'), where('userId', '==', people.ownerA.uid),
    orderBy('createdAt', 'desc'), limit(100))), true);
  await observe('mechanic queries quotes by workshopId only (QuoteService compatibility)', () =>
    getDocs(query(collection(M, 'quotes'), where('workshopId', '==', 'b1-workshop'),
      orderBy('createdAt', 'desc'), limit(100))));

  await observe('owner searches active workshops', () => getDocs(query(
    collection(A, 'workshops'), where('isActive', '==', true), orderBy('rating', 'desc'), limit(50))), true);
  await observe('guest searches workshops', () => getDocs(query(
    collection(G, 'workshops'), where('isActive', '==', true), orderBy('rating', 'desc'), limit(50))), false);
  await observe('mechanic reads invoice template (missing match rule)', () =>
    getDoc(doc(M, 'invoice_templates', 'b1-template')), false);

  await observe('owner queries visible maintenance by vehicleId', () => getDocs(query(
    collection(A, 'maintenance_records'), where('vehicleId', '==', 'b1-car-a'),
    where('isVisible', '==', true), orderBy('date', 'desc'))), true);
  await observe('owner queries maintenance by ownerId', () => getDocs(query(
    collection(A, 'maintenance_records'), where('ownerId', '==', people.ownerA.uid))), true);
  await observe('other owner queries maintenance of vehicle A', () => getDocs(query(
    collection(B, 'maintenance_records'), where('vehicleId', '==', 'b1-car-a'),
    where('isVisible', '==', true))), false);
  await observe('guest queries maintenance', () => getDocs(query(
    collection(G, 'maintenance_records'), where('ownerId', '==', people.ownerA.uid))), false);

  await observe('owner queries reminders by userId and dueDate', () => getDocs(query(
    collection(A, 'reminders'), where('userId', '==', people.ownerA.uid),
    orderBy('dueDate', 'asc'))), true);
  await observe('other owner queries reminders of A', () => getDocs(query(
    collection(B, 'reminders'), where('userId', '==', people.ownerA.uid))), false);
  await observe('guest queries reminders', () => getDocs(query(
    collection(G, 'reminders'), where('userId', '==', people.ownerA.uid))), false);

  await observe('owner queries expenses by userId', () => getDocs(query(
    collection(A, 'expenses'), where('userId', '==', people.ownerA.uid))), true);
  await observe('other owner queries expenses of A', () => getDocs(query(
    collection(B, 'expenses'), where('userId', '==', people.ownerA.uid))), false);
  await observe('guest queries expenses', () => getDocs(query(
    collection(G, 'expenses'), where('userId', '==', people.ownerA.uid))), false);

  await observe('mechanic queries invoices by workshopId', () => getDocs(query(
    collection(M, 'invoices'), where('workshopId', '==', people.mechanic.uid))), true);
  await observe('owner queries invoices by customerId', () => getDocs(query(
    collection(A, 'invoices'), where('customerId', '==', people.ownerA.uid))), true);
  await observe('other owner queries invoices of workshop', () => getDocs(query(
    collection(B, 'invoices'), where('workshopId', '==', people.mechanic.uid))), false);
  await observe('mechanic queries invoice date range', () => getDocs(query(
    collection(M, 'invoices'), where('workshopId', '==', people.mechanic.uid),
    where('issueDate', '>=', '2027-01-01'),
    orderBy('issueDate', 'desc'), limit(100))), true);

  await observe('mechanic queries inventory items by workshopId', () => getDocs(query(
    collection(M, 'inventory_items'), where('workshopId', '==', people.mechanic.uid))), true);
  await observe('owner queries inventory items of mechanic', () => getDocs(query(
    collection(A, 'inventory_items'), where('workshopId', '==', people.mechanic.uid))), false);
  await observe('mechanic queries movements by workshopId and itemId', () => getDocs(query(
    collection(M, 'inventory_movements'), where('workshopId', '==', people.mechanic.uid),
    where('itemId', '==', 'b1-item'))), true);
  await observe('guest queries inventory movements', () => getDocs(query(
    collection(G, 'inventory_movements'), where('workshopId', '==', people.mechanic.uid))), false);

  console.log(JSON.stringify({ kind: 'b1-query-audit', project: 'demo-mymechanic-rules', rows }, null, 2));
} finally {
  await env.cleanup();
}
