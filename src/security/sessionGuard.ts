import type { StoreApi } from 'zustand';
import { auth } from '../services/firebase';
import { createSessionEpoch } from './sessionEpoch';

export const userSessionEpoch = createSessionEpoch();

export const captureUserSession = () =>
    userSessionEpoch.capture(() => auth.currentUser?.uid ?? null);

// Ogni operazione asincrona ha un proprio scope: un risultato o un listener
// precedente non può modificare gli store dopo un cambio account.
export const scopeStore = <T>(set: StoreApi<T>['setState'], get: StoreApi<T>['getState']) => {
    const session = captureUserSession();
    const commit: StoreApi<T>['setState'] = session.guard((next, replace) => set(next, replace));
    const read = () => {
        session.assertCurrent();
        return get();
    };
    return { session, commit, read };
};
