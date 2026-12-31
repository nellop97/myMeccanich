import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import {
  parseExpenseAmountCents, normalizeExpenseDate, normalizeExpenseRecords,
  calculateExpenseStats, isOwnedActiveVehicle,
} from '../src/utils/expenseData.ts';

test('importi in centesimi: virgola, punto e precisione; nessun parsing parziale', () => {
  for (const [input, cents] of [['12,50', 1250], ['12.50', 1250], ['0,01', 1], [' 2 ', 200], ['0.1', 10]]) {
    assert.equal(parseExpenseAmountCents(input), cents);
  }
  for (const input of ['', '0', '-1', 'Infinity', '12abc', '1e3', '3,141', '1.000,00', '999999999999999999999']) {
    assert.equal(parseExpenseAmountCents(input), null, input);
  }
});

test('date locali e Timestamp senza spostare il giorno; invalidi esclusi', () => {
  const local = normalizeExpenseDate('2026-03-29');
  assert.equal(local.getFullYear(), 2026);
  assert.equal(local.getMonth(), 2);
  assert.equal(local.getDate(), 29);
  assert.equal(local.getHours(), 12);
  const iso = '2026-03-29T10:00:00.000Z';
  assert.equal(normalizeExpenseDate(iso).toISOString(), iso);
  assert.equal(normalizeExpenseDate({ toDate: () => new Date(iso) }).toISOString(), iso);
  for (const value of ['invalid', '2026-02-31', '2026-02-31T00:00:00Z', new Date(NaN), null, 0,
    { toDate: () => { throw Error('bad timestamp'); } }]) {
    assert.equal(normalizeExpenseDate(value), null);
  }
});

const fixture = [
  { id: 'legacy', userId: 'owner-a', carId: 'car-a', category: 'tolls', amount: '12,50', date: '2026-02-01' },
  { id: 'canonical', userId: 'owner-a', vehicleId: 'car-a', carId: 'car-a', category: 'toll', amount: 0.1, date: '2026-02-02' },
  { id: 'canonical', userId: 'owner-a', vehicleId: 'car-a', carId: 'car-a', category: 'toll', amount: 0.1, date: '2026-02-02' },
  { id: 'unknown', userId: 'owner-a', vehicleId: 'car-a', category: 'unknown', amount: 0.2, date: '2026-02-03' },
  { id: 'other-car', userId: 'owner-a', vehicleId: 'car-b', category: 'washing', amount: 10, date: '2026-02-04' },
  { id: 'previous', userId: 'owner-a', vehicleId: 'car-a', category: 'registration', amount: 10, date: '2026-01-31' },
  { id: 'outside', userId: 'owner-a', vehicleId: 'car-a', category: 'tax', amount: 20, date: '2025-12-31' },
  { id: 'foreign', userId: 'owner-b', vehicleId: 'car-a', amount: 500, date: '2026-02-02' },
  { id: 'conflict', userId: 'owner-a', vehicleId: 'car-a', carId: 'car-b', amount: 500, date: '2026-02-02' },
  { id: 'bad-date', userId: 'owner-a', carId: 'car-a', amount: 500, date: 'invalid' },
  { id: 'bad-amount', userId: 'owner-a', carId: 'car-a', amount: NaN, date: '2026-02-02' },
];

test('normalizzazione legacy, dedup documenti, categorie, isolamento UID e dati non validi', () => {
  const { expenses, excludedCount } = normalizeExpenseRecords(fixture, 'owner-a');
  assert.equal(expenses.length, 6);
  assert.equal(excludedCount, 4);
  assert.deepEqual(expenses.find(e => e.id === 'legacy'), {
    id: 'legacy', userId: 'owner-a', vehicleId: 'car-a', category: 'toll',
    amountCents: 1250, description: 'Spesa senza descrizione', date: new Date(2026, 1, 1, 12),
  });
  assert.equal(expenses.find(e => e.id === 'unknown').category, 'other');
  assert.equal(expenses.find(e => e.id === 'outside').category, 'registration');
});

test('totali esatti in centesimi sul periodo e veicolo; precedente e media calcolati sui dati corretti', () => {
  const { expenses } = normalizeExpenseRecords(fixture, 'owner-a');
  const now = new Date(2026, 1, 15, 12);
  const stats = calculateExpenseStats(expenses, 'car-a', 'month', now);
  assert.equal(stats.totalCents, 1280);
  assert.equal(stats.categoryTotals.toll, 1260);
  assert.equal(stats.categoryTotals.other, 20);
  assert.equal(stats.previousTotalCents, 1000);
  assert.ok(Math.abs(stats.variation - 28) < 1e-10);
  assert.deepEqual(stats.expenses.map(e => e.id), ['unknown', 'canonical', 'legacy']);
  const allCars = calculateExpenseStats(expenses, null, 'month', now);
  assert.equal(allCars.totalCents, 2280);
  assert.equal(allCars.averagePerVehicleCents, 1140);
  const year = calculateExpenseStats(expenses, 'car-a', 'year', now);
  assert.equal(year.totalCents, 2280);
  assert.equal(year.previousTotalCents, 2000);
  assert.equal(calculateExpenseStats(expenses, null, 'all', now).variation, null);
  assert.equal(calculateExpenseStats(expenses, 'missing-car', 'month', now).totalCents, 0);
});

test('scrittura consentita solo per veicolo attivo del proprietario, userId come fallback', () => {
  assert.equal(isOwnedActiveVehicle({ ownerId: 'a', userId: 'a', isActive: true }, 'a'), true);
  assert.equal(isOwnedActiveVehicle({ userId: 'a' }, 'a'), true);
  assert.equal(isOwnedActiveVehicle({ ownerId: 'b', userId: 'a' }, 'a'), false);
  assert.equal(isOwnedActiveVehicle({ ownerId: 'a', isActive: false }, 'a'), false);
  assert.equal(isOwnedActiveVehicle({}, ''), false);
});

// Esegue il callback reale del hook con stub locali per React/navigation/Firebase.
// Nessun SDK Firebase, emulatore o dato di produzione viene contattato.
test('focus aggiorna le spese, errore distinto da zero e risposta dopo cambio utente ignorata', async () => {
  const source = readFileSync(new URL('../src/hooks/useExpenses.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const slots = [];
  let cursor = 0;
  let focusCallback;
  const auth = { currentUser: { uid: 'owner-a' } };
  const pending = [];
  const exports = {};
  const stubs = {
    react: {
      useState(initial) {
        const index = cursor++;
        if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
        return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }];
      },
      useCallback: fn => fn,
    },
    '@react-navigation/native': { useFocusEffect: callback => { focusCallback = callback; } },
    'firebase/firestore': {
      collection: (_db, name) => name,
      query: (name, condition) => ({ name, condition }),
      where: (field, op, value) => ({ field, op, value }),
      getDocs: request => new Promise((resolve, reject) => pending.push({ request, resolve, reject })),
    },
    '../services/firebase': { auth, db: {} },
    './useAuth': { useAuth: () => ({ user: auth.currentUser, initializing: false }) },
    '../utils/expenseData': { normalizeExpenseRecords, isOwnedActiveVehicle },
  };
  runInNewContext(compiled, { exports, require: name => stubs[name] });
  const render = () => { cursor = 0; return exports.useExpenses(); };
  const flush = () => new Promise(resolve => setImmediate(resolve));
  const complete = (items) => {
    const reads = pending.splice(0, 3);
    assert.equal(reads.length, 3);
    const expenseRead = reads.find(read => read.request.name === 'expenses');
    assert.deepEqual(expenseRead.request.condition, { field: 'userId', op: '==', value: 'owner-a' });
    expenseRead.resolve({ docs: items.map(item => ({ id: item.id, data: () => item })) });
    reads.filter(read => read !== expenseRead).forEach(read => read.resolve({ docs: [] }));
  };
  assert.equal(render().status, 'loading');
  let cleanup = focusCallback();
  complete(fixture.slice(0, 1));
  await flush();
  assert.equal(render().status, 'ready');
  assert.equal(render().expenses.length, 1);
  // Tornando da un'aggiunta, la navigazione esegue nuovamente il focus callback.
  cleanup();
  cleanup = focusCallback();
  complete(fixture.slice(0, 2));
  await flush();
  assert.equal(render().expenses.length, 2);
  cleanup();
  cleanup = focusCallback();
  const failedReads = pending.splice(0, 3);
  failedReads[0].reject(new Error('offline'));
  failedReads.slice(1).forEach(read => read.resolve({ docs: [] }));
  await flush();
  assert.equal(render().status, 'error');
  assert.equal(render().expenses.length, 0);
  cleanup();
  cleanup = focusCallback();
  auth.currentUser = { uid: 'owner-b' };
  const stale = pending.splice(0, 3);
  stale.forEach(read => read.resolve({ docs: [] }));
  await flush();
  assert.equal(render().uid, 'owner-b');
  assert.equal(render().status, 'loading');
  assert.equal(render().expenses.length, 0);
  cleanup();
});
