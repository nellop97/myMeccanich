import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import * as helpers from '../src/utils/vehicleEdit.ts';
import { createSessionEpoch } from '../src/security/sessionEpoch.ts';

const baseline = { make: 'Fiat', model: 'Panda', year: 2015, licensePlate: 'AB123CD',
  ownerId: 'owner-a', userId: 'owner-a', isActive: true, mileage: 60000,
  transferPending: false, images: ['image'], notes: 'non modificare' };
const original = helpers.vehicleEditFields(baseline);

test('route add separata da edit e richieste malformate fail-closed', () => {
  assert.deepEqual(helpers.resolveVehicleRoute(undefined), { mode: 'add' });
  assert.deepEqual(helpers.resolveVehicleRoute({ vehicleId: 'car-a' }), { mode: 'edit', vehicleId: 'car-a' });
  for (const value of [null, {}, { vehicleId: undefined }, { vehicleId: '' },
    { vehicleId: 12 }, { vehicleId: 'car/a' }, { vehicleId: ' car-a' }]) {
    assert.equal(helpers.resolveVehicleRoute(value).mode, 'invalid');
  }
});

test('precompilazione senza default inventati; patch allowlist e no-op', () => {
  assert.deepEqual(original, { make: 'Fiat', model: 'Panda', year: '2015' });
  assert.deepEqual(helpers.vehicleEditFields({}), { make: '', model: '', year: '' });
  assert.deepEqual(helpers.planVehicleEdits(original, original, 2026), { patch: {}, errors: {} });
  assert.deepEqual(helpers.planVehicleEdits(original,
    { ...original, make: ' Fiat ', model: ' Panda 4x4 ', year: '2016', licensePlate: 'XX999XX', ownerId: 'owner-b' }, 2026),
    { patch: { model: 'Panda 4x4', year: 2016 }, errors: {} });
  assert.deepEqual(helpers.planVehicleEdits(helpers.vehicleEditFields({}), { make: '', model: 'Panda', year: '' }, 2026),
    { patch: { model: 'Panda' }, errors: {} });
});

test('validazione dei soli campi cambiati e conflitto sui campi toccati', () => {
  const invalid = helpers.planVehicleEdits(original, { make: '', model: 'a'.repeat(101), year: '2015x' }, 2026);
  assert.deepEqual(Object.keys(invalid.errors).sort(), ['make', 'model', 'year']);
  assert.deepEqual(invalid.patch, {});
  assert.ok(helpers.planVehicleEdits(original, { ...original, year: '2028' }, 2026).errors.year);
  assert.equal(helpers.hasVehicleEditConflict(original, { ...baseline, mileage: 70000, make: 'Alfa Romeo' }, { model: 'Punto' }), false);
  assert.equal(helpers.hasVehicleEditConflict(original, { ...baseline, model: 'Punto' }, { model: '500' }), true);
});

test('ownership UID canonica, nessuna autorizzazione tramite email, alias o trasferimento pendente', () => {
  assert.equal(helpers.canEditOwnedVehicle(baseline, 'owner-a'), true);
  for (const data of [{ ...baseline, ownerId: 'owner-b' }, { ...baseline, ownerId: 'mail@example.com' },
    { ...baseline, ownerId: undefined }, { ...baseline, isActive: false }, { ...baseline, transferPending: true }]) {
    assert.equal(helpers.canEditOwnedVehicle(data, 'owner-a'), false);
  }
  assert.equal(helpers.canEditOwnedVehicle(baseline, ''), false);
});

// Esegue servizio effettivo con stub locali di Firestore; niente rete/dati reali.
const createHarness = (overrides = {}) => {
  const source = readFileSync(new URL('../src/services/VehicleEditService.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
  } }).outputText;
  const epoch = createSessionEpoch();
  let uid = 'owner-a';
  epoch.transition(uid);
  const session = epoch.capture(() => uid);
  let current = { ...baseline };
  const writes = [];
  let transactionCount = 0;
  let getCount = 0;
  const snapshot = () => ({ exists: () => current !== null, data: () => current });
  const doc = (_db, name, id) => ({ name, id });
  const exports = {};
  const stubs = {
    'firebase/firestore': {
      doc,
      getDocFromServer: async ref => {
        assert.equal(ref.id, 'car-a');
        getCount++;
        await overrides.beforeLoad?.();
        return snapshot();
      },
      runTransaction: async (_db, callback) => {
        transactionCount++;
        await callback({
          get: async ref => {
            assert.equal(ref.id, 'car-a');
            await overrides.beforeRead?.();
            return snapshot();
          },
          update: (ref, patch) => writes.push({ ref, patch }),
        });
      },
      serverTimestamp: () => 'server-time',
    },
    './firebase': { db: {} },
    '../utils/vehicleEdit': helpers,
  };
  runInNewContext(compiled, { exports, require: name => stubs[name] });
  return { ...exports, session, writes,
    setCurrent: data => { current = data; },
    counts: () => ({ transactionCount, getCount }),
    rotateSession: () => { uid = null; epoch.transition(null); uid = 'owner-a'; epoch.transition(uid); },
  };
};

test('servizio legge il veicolo reale e non scrive per assente, non proprietario o inattivo', async () => {
  const h = createHarness();
  const data = await h.loadVehicleForEdit('car-a', h.session);
  assert.equal(data.licensePlate, baseline.licensePlate);
  assert.deepEqual(data.original, original);
  for (const invalid of [null, { ...baseline, ownerId: 'owner-b' }, { ...baseline, isActive: false }, { ...baseline, transferPending: true }]) {
    h.setCurrent(invalid);
    await assert.rejects(h.loadVehicleForEdit('car-a', h.session), error => error.code === 'unavailable');
    await assert.rejects(h.saveVehicleEdits('car-a', original, { ...original, model: 'Punto' }, h.session),
      error => error.code === 'unavailable');
  }
  assert.equal(h.writes.length, 0);
});

test('transazione aggiorna soltanto documento esistente, lascia invariati dati estranei e no-op', async () => {
  const h = createHarness();
  await h.saveVehicleEdits('car-a', original, original, h.session);
  assert.equal(h.counts().transactionCount, 0);
  h.setCurrent({ ...baseline, mileage: 65000 });
  await h.saveVehicleEdits('car-a', original, { ...original, model: '500', ownerId: 'owner-b' }, h.session);
  assert.equal(h.writes.length, 1);
  assert.equal(h.writes[0].ref.id, 'car-a');
  assert.deepEqual({ ...h.writes[0].patch }, { model: '500', updatedAt: 'server-time' });
  h.setCurrent({ ...baseline, model: 'Punto' });
  await assert.rejects(h.saveVehicleEdits('car-a', original, { ...original, model: '500' }, h.session),
    error => error.code === 'conflict');
  assert.equal(h.writes.length, 1);
});

test('logout/login stesso UID durante lettura o transazione invalida sessione senza update', async () => {
  let h;
  h = createHarness({ beforeLoad: () => h.rotateSession() });
  await assert.rejects(h.loadVehicleForEdit('car-a', h.session), error => error.name === 'SessionChangedError');
  h = createHarness({ beforeRead: () => h.rotateSession() });
  await assert.rejects(h.saveVehicleEdits('car-a', original, { ...original, model: '500' }, h.session),
    error => error.name === 'SessionChangedError');
  assert.equal(h.writes.length, 0);
});
