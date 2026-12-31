import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { createSessionEpoch } from '../src/security/sessionEpoch.ts';
import { selectVehicleExpenseRecords } from '../src/utils/expenseData.ts';

const record = (id, fields = {}) => ({
  id, userId: 'owner-a', vehicleId: 'car-a', category: 'fuel',
  amount: 0.1, date: '2026-02-01', ...fields,
});

const lastDay = '2026-02-06T09:00:00.000Z';
const legacy = record('legacy', {
  vehicleId: undefined, carId: 'car-a', category: 'tax',
  amount: '12,50', date: { toDate: () => new Date(lastDay) },
  ownerId: 'stale-owner', notes: 'Nota', mileage: 100, receipt: 'receipt.pdf',
  createdAt: '2026-02-06', description: 'Bollo',
});

const fixture = [
  record('day1'),
  record('day2', { date: '2026-02-02', amount: 0.2 }),
  record('day3', { date: '2026-02-03' }),
  record('day4', { date: '2026-02-04', category: 'tolls' }),
  record('day5', { date: '2026-02-05' }),
  legacy,
  record('other-car', { vehicleId: 'car-b', amount: 50, date: '2026-03-01' }),
  record('foreign', { userId: 'owner-b', ownerId: 'owner-a', amount: 500, date: '2026-03-01' }),
  record('no-user', { userId: undefined, ownerId: 'owner-a', amount: 500 }),
  record('bad', { amount: NaN }),
  record('conflict', { carId: 'car-b' }),
];

test('selezione legacy/canonica: solo UID e lista veicoli, data e importo normalizzati', () => {
  const selected = selectVehicleExpenseRecords([...fixture, legacy], 'owner-a', ['car-a']);
  assert.deepEqual(selected.map(item => item.id), ['legacy', 'day5', 'day4', 'day3', 'day2', 'day1']);
  assert.equal(selected[0].ownerId, 'owner-a');
  assert.equal(selected[0].vehicleId, 'car-a');
  assert.equal(selected[0].category, 'registration');
  assert.equal(selected[0].amount, 12.5);
  assert.equal(selected[0].date.toISOString(), lastDay);
  assert.equal(selected[0].notes, 'Nota');
  assert.equal(selected[0].mileage, 100);
  assert.equal(selected[0].receipt, 'receipt.pdf');
  assert.equal(selected[0].createdAt, '2026-02-06');
  assert.equal(selected[2].category, 'toll');
  assert.equal(selectVehicleExpenseRecords(fixture, 'owner-a', []).length, 0);
  assert.deepEqual(selectVehicleExpenseRecords(fixture, 'owner-a', ['car-a', 'car-b']).map(item => item.id),
    ['other-car', 'legacy', 'day5', 'day4', 'day3', 'day2', 'day1']);
});

const snapshot = items => ({
  size: items.length,
  docs: items.map(item => ({ id: item.id, data: () => ({ ...item, id: 'embedded-id' }) })),
});

// Esegue i metodi reali compilati con stub di SDK e React/Zustand; nessuna
// connessione. L'epoch importato è quello applicativo, non una stub di isCurrent.
function harness() {
  let uid = 'owner-a';
  const epoch = createSessionEpoch();
  epoch.transition(uid);
  const pending = [];
  let vehicleIds = ['car-a'];
  const slots = [];
  let cursor = 0;
  let state;
  const get = () => state;
  const set = next => { state = { ...state, ...(typeof next === 'function' ? next(state) : next) }; };
  const captureUserSession = () => epoch.capture(() => uid);
  const scopeStore = (write, read) => {
    const session = captureUserSession();
    return { session, commit: session.guard(write), read: () => { session.assertCurrent(); return read(); } };
  };

  const stubs = {
    react: {
      useState(initial) {
        const index = cursor++;
        if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
        return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }];
      },
      useCallback: fn => fn,
      useEffect: () => {},
    },
    zustand: { default: initialize => { state = initialize(set, get); return { getState: get }; } },
    'firebase/firestore': {
      collection: (_db, name) => name,
      query: (name, ...conditions) => ({ name, conditions }),
      where: (field, op, value) => ({ field, op, value }),
      orderBy: (...args) => ({ orderBy: args }),
      limit: value => ({ limit: value }),
      Timestamp: { fromDate: date => ({ toDate: () => date }) },
      getDocs: request => {
        if (request.name === 'vehicles') {
          return Promise.resolve(snapshot(vehicleIds.map(id => ({ id, ownerId: uid, isActive: true }))));
        }
        if (request.name !== 'expenses') return Promise.resolve(snapshot([]));
        return new Promise((resolve, reject) => pending.push({ request, resolve, reject }));
      },
    },
    '../services/firebase': { db: {} },
    './useAuthSync': { useUser: () => ({ authUser: uid ? { uid } : null, isAuthenticated: !!uid }) },
    '../store': { useStore: () => ({ user: { isLoggedIn: !!uid } }) },
    '../security/sessionGuard': { captureUserSession, scopeStore },
    '../utils/expenseData': { selectVehicleExpenseRecords },
  };
  const compile = path => {
    const source = readFileSync(new URL(path, import.meta.url), 'utf8');
    const compiled = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText;
    const exports = {};
    runInNewContext(compiled, { exports, require: name => stubs[name], console: { log() {}, error() {} } });
    return exports;
  };
  const flip = next => { uid = next; epoch.transition(next); };
  const read = () => {
    const item = pending.shift();
    assert.ok(item, 'attesa una query spese');
    assert.equal(item.request.name, 'expenses');
    assert.deepEqual(item.request.conditions, [{ field: 'userId', op: '==', value: uid }]);
    return item;
  };
  const emptyVehicles = () => { vehicleIds = []; };
  return { compile, read, pending, flip, emptyVehicles, resetCursor: () => { cursor = 0; } };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

test('useUserData: query UID, ultime cinque dopo il filtro/sort, Timestamp ed euro compatibili, guard epoch', async () => {
  const h = harness();
  const exports = h.compile('../src/hooks/useUserData.ts');
  const render = () => { h.resetCursor(); return exports.useUserData(); };
  const load = render().fetchAllUserData();
  await flush();
  h.read().resolve(snapshot(fixture));
  await load;
  let result = render();
  assert.deepEqual(Array.from(result.recentExpenses, e => e.id), ['legacy', 'day5', 'day4', 'day3', 'day2']);
  assert.equal(result.recentExpenses[0].date.toDate().toISOString(), lastDay);
  assert.equal(result.recentExpenses[0].ownerId, 'owner-a');
  assert.equal(result.recentExpenses[0].amount, 12.5);
  assert.equal(result.stats.totalExpenses, 13);

  const oldLoad = result.fetchAllUserData();
  await flush();
  const oldQuery = h.read();
  h.flip(null);
  h.flip('owner-a');
  assert.equal(render().recentExpenses.length, 0, 'dati del precedente epoch invisibili anche con UID uguale');
  const freshLoad = render().fetchAllUserData();
  await flush();
  h.read().resolve(snapshot([record('new', { amount: 3 })]));
  await freshLoad;
  oldQuery.resolve(snapshot(fixture));
  await oldLoad;
  result = render();
  assert.deepEqual(Array.from(result.recentExpenses, e => e.id), ['new']);

  h.emptyVehicles();
  await result.fetchAllUserData();
  assert.equal(h.pending.length, 0, 'nessuna query se lista veicoli vuota');
  assert.equal(render().recentExpenses.length, 0);
});

test('useCarsStore: query UID, ISO/euro, categoria e metadata compatibili; risposta stale non committata', async () => {
  const h = harness();
  const { useCarsStore } = h.compile('../src/store/useCarsStore.ts');
  const get = useCarsStore.getState;
  const load = get().fetchExpenses('car-a');
  h.read().resolve(snapshot(fixture));
  await load;
  assert.deepEqual(Array.from(get().expenses, e => e.id), ['legacy', 'day5', 'day4', 'day3', 'day2', 'day1']);
  const first = get().expenses[0];
  assert.equal(first.date, lastDay);
  assert.equal(first.category, 'registration');
  assert.equal(first.amount, 12.5);
  assert.equal(first.mileage, 100);
  assert.equal(first.receipt, 'receipt.pdf');
  assert.equal(get().getVehicleStats('car-a').totalExpenses, 13.1);

  const oldLoad = get().fetchExpenses('car-a');
  const oldQuery = h.read();
  h.flip(null);
  get().resetStore();
  h.flip('owner-a');
  const freshLoad = get().fetchExpenses('car-b');
  h.read().resolve(snapshot(fixture));
  await freshLoad;
  oldQuery.resolve(snapshot(fixture));
  await oldLoad;
  assert.deepEqual(Array.from(get().expenses, e => e.id), ['other-car']);

  h.flip(null);
  get().resetStore();
  await get().fetchExpenses('car-a');
  assert.equal(h.pending.length, 0, 'utente non autenticato: nessuna query');
  assert.equal(get().expenses.length, 0);
});
