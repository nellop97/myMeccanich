import assert from 'node:assert/strict';
import test from 'node:test';
import { createSessionEpoch, SessionChangedError, deviceSettingsOnly } from '../src/security/sessionEpoch.ts';

test('logout e nuovo account scartano una risposta asincrona accodata in precedenza', async () => {
    const epoch = createSessionEpoch();
    let uid = 'A';
    const currentUid = () => uid;
    epoch.transition(uid);
    const old = epoch.capture(currentUid);
    let resolve;
    const deferred = new Promise(done => { resolve = done; });
    const data = [];
    const pending = deferred.then(old.guard(value => data.push(value)));

    uid = null;
    epoch.transition(uid);
    uid = 'B';
    epoch.transition(uid);
    const next = epoch.capture(currentUid);
    next.guard(value => data.push(value))('B');
    resolve('A');
    await pending;

    assert.deepEqual(data, ['B']);
    assert.throws(() => old.assertCurrent(), SessionChangedError);
    assert.equal(next.isCurrent(), true);
});

test('la modifica del Firebase UID invalida prima ancora del callback di reset', () => {
    const epoch = createSessionEpoch();
    let uid = 'A';
    epoch.transition(uid);
    const old = epoch.capture(() => uid);
    uid = 'B';
    assert.equal(old.isCurrent(), false);
    assert.equal(epoch.capture(() => uid).isCurrent(), false);
    epoch.transition(uid);
    const next = epoch.capture(() => uid);
    assert.equal(next.isCurrent(), true);
    assert.equal(next.isCurrent('A'), false);
    assert.throws(() => next.assertCurrent('A'), SessionChangedError);
});

test('il logout invalida l’epoch anche se si rientra con lo stesso account', () => {
    const epoch = createSessionEpoch();
    let uid = 'A';
    epoch.transition(uid);
    const old = epoch.capture(() => uid);
    uid = null;
    epoch.transition(uid);
    uid = 'A';
    epoch.transition(uid);
    assert.equal(old.isCurrent(), false);
    assert.equal(epoch.capture(() => uid).isCurrent(), true);
});

test('un cambio ruolo forza il reset, un evento duplicato no', () => {
    const epoch = createSessionEpoch();
    const uid = 'A';
    assert.equal(epoch.transition(uid), true);
    const old = epoch.capture(() => uid);
    assert.equal(epoch.transition(uid), false);
    assert.equal(old.isCurrent(), true);
    assert.equal(epoch.transition(uid, true), true);
    assert.equal(old.isCurrent(), false);
    assert.equal(epoch.capture(() => uid).isCurrent(), true);
});

test('una sessione senza autenticazione non può committare dati', () => {
    const epoch = createSessionEpoch();
    epoch.transition(null);
    const guest = epoch.capture(() => null);
    let called = false;
    guest.guard(() => { called = true; })();
    assert.equal(called, false);
    assert.throws(() => guest.assertCurrent(), SessionChangedError);
});

test('la reidratazione conserva preferenze ma scarta dati utente e sessione persistiti', () => {
    const defaults = {
        darkMode: false,
        preferences: { language: 'it', theme: 'auto' },
        appSettings: { appVersion: '1.0.0', firstLaunch: true },
    };
    const previous = {
        darkMode: true,
        preferences: { theme: 'dark' },
        appSettings: { firstLaunch: false },
        user: { id: 'A', email: 'example@invalid', isLoggedIn: true },
        isLoading: true,
    };
    assert.deepEqual(deviceSettingsOnly(previous, defaults), {
        darkMode: true,
        preferences: { language: 'it', theme: 'dark' },
        appSettings: { appVersion: '1.0.0', firstLaunch: false },
    });
});
