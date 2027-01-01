// src/hooks/useAuth.ts - CON LETTURA FIRESTORE PER USERTYPE
import { useSyncExternalStore } from 'react';
import { onAuthStateChanged, signOut as firebaseSignOut, type User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, type DocumentData } from 'firebase/firestore';
import { auth, db } from '../services/firebase';
import { captureUserSession } from '../security/sessionGuard';
import { transitionUserSession } from '../security/sessionReset';
import { SessionChangedError } from '../security/sessionEpoch';
import { useStore } from '../store';
import { buildUserDisplayName } from '../utils/authUtils';

export interface AuthUser {
    uid: string;
    email: string | null;
    displayName: string | null;
    name?: string;
    firstName?: string;
    lastName?: string;
    photoURL?: string | null;
    phoneNumber?: string | null;
    emailVerified: boolean;
    userType?: 'user' | 'mechanic';
    role?: 'owner' | 'mechanic';
    isMechanic: boolean;
    workshopName?: string;
    workshopInfo?: {
        phone?: string;
        name?: string;
        address?: string;
        vatNumber?: string;
    };
    address?: string;
    vatNumber?: string;
    rating?: number;
    reviewsCount?: number;
    verified?: boolean;
    profileComplete?: boolean;
    mechanicLicense?: string;
    loginProvider?: string;
    createdAt?: any;
    lastLoginAt?: any;
}

// Combina dati Firebase Auth con il documento Firestore dell'utente
const buildAuthUser = (firebaseUser: FirebaseUser, userData: DocumentData): AuthUser => ({
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    // Il profilo salva il nome solo su Firestore: Firebase Auth resta come riserva
    displayName: userData.displayName || firebaseUser.displayName,
    photoURL: userData.photoURL || firebaseUser.photoURL,
    phoneNumber: userData.phone || firebaseUser.phoneNumber,
    emailVerified: firebaseUser.emailVerified,
    // Dati da Firestore
    name: userData.name || firebaseUser.displayName,
    firstName: userData.firstName,
    lastName: userData.lastName,
    userType: userData.userType, // 'user' o 'mechanic'
    role: userData.role, // 'owner' o 'mechanic'
    isMechanic: userData.userType === 'mechanic' || userData.role === 'mechanic',
    workshopName: userData.workshopName,
    address: userData.address,
    vatNumber: userData.vatNumber,
    workshopInfo: userData.workshopName ? {
        name: userData.workshopName,
        address: userData.address,
        vatNumber: userData.vatNumber,
    } : undefined,
    rating: userData.rating,
    reviewsCount: userData.reviewsCount,
    verified: userData.verified,
    profileComplete: userData.profileComplete,
    mechanicLicense: userData.mechanicLicense,
    loginProvider: userData.loginProvider,
    createdAt: userData.createdAt,
    lastLoginAt: userData.lastLoginAt,
});

// Una sola sorgente condivisa: ogni schermata osserva lo stesso utente e lo stesso
// caricamento, senza aprire un nuovo listener Firebase al proprio mount.
interface AuthSnapshot {
    user: AuthUser | null;
    initializing: boolean;
    loading: boolean;
}

let snapshot: AuthSnapshot = { user: null, initializing: true, loading: false };
const listeners = new Set<() => void>();
let started = false;
let profileRequest = 0;

const getSnapshot = () => snapshot;

const publish = (next: AuthSnapshot) => {
    snapshot = next;
    const loading = next.loading || next.initializing;
    if (useStore.getState().isLoading !== loading) useStore.getState().setLoading(loading);
    listeners.forEach(listener => listener());
};

const fallbackUser = (firebaseUser: FirebaseUser): AuthUser =>
    buildAuthUser(firebaseUser, { userType: 'user', role: 'owner' });

const applyProfile = (user: AuthUser) => {
    const previous = snapshot.user;
    if (previous?.uid === user.uid &&
        (previous.userType !== user.userType || previous.role !== user.role)) {
        // Anche un cambio di ruolo invalida operazioni e cache della sessione.
        publish({ user: null, initializing: true, loading: false });
        transitionUserSession(user.uid, true);
    }

    const current = useStore.getState().user;
    useStore.getState().setUser({
        ...(current?.id === user.uid ? current : {}),
        id: user.uid,
        name: buildUserDisplayName(user),
        email: user.email || '',
        isLoggedIn: true,
        firstName: user.firstName,
        lastName: user.lastName,
        userType: user.userType,
        role: user.role,
        profileComplete: user.profileComplete,
        mechanicLicense: user.mechanicLicense,
        loginProvider: user.loginProvider,
        rating: user.rating,
        reviewsCount: user.reviewsCount,
        verified: user.verified,
        photoURL: user.photoURL || undefined,
        // Conserva il criterio di instradamento già usato da useAuthSync.
        isMechanic: user.userType === 'mechanic',
        phoneNumber: user.phoneNumber || undefined,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt,
        workshopName: user.workshopName || user.workshopInfo?.name || undefined,
        workshopAddress: user.address || user.workshopInfo?.address || undefined,
        vatNumber: user.vatNumber || user.workshopInfo?.vatNumber || undefined,
    });
    publish({ user, initializing: false, loading: false });
};

const readProfile = async (firebaseUser: FirebaseUser, fallback: boolean) => {
    const session = captureUserSession();
    const request = ++profileRequest;
    const isCurrent = () => session.isCurrent() && session.uid === firebaseUser.uid &&
        request === profileRequest;

    try {
        const profile = await getDoc(doc(db, 'users', firebaseUser.uid));
        if (!isCurrent()) return;

        if (profile.exists()) {
            applyProfile(buildAuthUser(firebaseUser, profile.data()));
        } else if (fallback) {
            applyProfile(fallbackUser(firebaseUser));
        }
    } catch (error) {
        if (!isCurrent()) return;
        console.error('Errore lettura profilo autenticato:', error);
        // Il primo login mantiene il fallback preesistente. Un refresh fallito
        // non sostituisce un profilo già caricato con dati incompleti.
        if (fallback) applyProfile(fallbackUser(firebaseUser));
    }
};

const handleAuthChange = (firebaseUser: FirebaseUser | null) => {
    const uid = firebaseUser?.uid ?? null;
    // Un callback già accodato non deve riportare indietro l'identità.
    if ((auth.currentUser?.uid ?? null) !== uid) return;

    if (firebaseUser && snapshot.user?.uid !== uid) {
        publish({ user: null, initializing: true, loading: false });
    }
    const changed = transitionUserSession(uid);
    if (!firebaseUser) {
        profileRequest++;
        publish({ user: null, initializing: false, loading: false });
        return;
    }

    if (changed && !snapshot.initializing) {
        publish({ user: null, initializing: true, loading: false });
    }
    void readProfile(firebaseUser, snapshot.user === null);
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (!started) {
        started = true;
        // La sottoscrizione dura quanto l'app, anche se cambia la schermata.
        onAuthStateChanged(auth, handleAuthChange);
    }
    return () => { listeners.delete(listener); };
};

// Il promise di sign-in può risolversi prima del listener. Converge nello stesso
// confine idempotente e fornisce un token anche a Login e Register.
export const captureAuthenticatedSession = (expectedUid: string) => {
    if (auth.currentUser?.uid !== expectedUid) throw new SessionChangedError();
    if (transitionUserSession(expectedUid)) {
        publish({ user: null, initializing: true, loading: false });
    }
    const session = captureUserSession();
    session.assertCurrent(expectedUid);
    return session;
};

/** Rilegge il profilo dopo una modifica, senza riaprire listener Firebase. */
export const refreshAuthUser = async (): Promise<void> => {
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) return;
    if (transitionUserSession(firebaseUser.uid)) {
        publish({ user: null, initializing: true, loading: false });
    }
    await readProfile(firebaseUser, snapshot.user === null);
};

const signOut = async () => {
    const session = captureUserSession();
    publish({ ...snapshot, loading: true });
    try {
        await firebaseSignOut(auth);
        // Idempotente se onAuthStateChanged ha già gestito il logout;
        // se è iniziato un nuovo login non azzeriamo la nuova sessione.
        if (!auth.currentUser) handleAuthChange(null);
    } catch (error) {
        console.error('Errore logout:', error);
        throw error;
    } finally {
        if (session.isCurrent()) publish({ ...snapshot, loading: false });
    }
};

export function useAuth() {
    const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
    if (state.user && state.user.uid !== auth.currentUser?.uid) {
        return { user: null, initializing: true, loading: false, signOut };
    }
    return { ...state, signOut };
}

// Hook semplificato per controllare il tipo di utente
export function useUserType() {
    const { user } = useAuth();

    return {
        isMechanic: user?.isMechanic || false,
        isOwner: !user?.isMechanic,
        userType: user?.userType,
        role: user?.role,
    };
}