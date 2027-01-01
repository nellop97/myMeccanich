// src/services/firebase.ts - Firebase 10.x per tutte le piattaforme
import { Platform } from 'react-native';
import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, inMemoryPersistence, initializeAuth, Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, Firestore } from 'firebase/firestore';
import { connectStorageEmulator, getStorage, FirebaseStorage } from 'firebase/storage';
import { connectFunctionsEmulator, getFunctions, Functions } from 'firebase/functions';
import { isDemoMode } from '../config/demoMode';
import { installDemoNetworkGuard } from '../security/demoNetworkGuard';

const demoMode = isDemoMode();
if (demoMode) installDemoNetworkGuard();

// Configurazione Firebase
const productionFirebaseConfig = {
    apiKey: "AIzaSyC-AmP6d3a_VVXJnCWVHB1WmU_wPHF0ISI",
    authDomain: "mymecanich.firebaseapp.com",
    projectId: "mymecanich",
    storageBucket: "mymecanich.firebasestorage.app",
    messagingSenderId: "619020396283",
    appId: "1:619020396283:web:883f0ca48dce8c4d05b25e"
};

const demoFirebaseConfig = {
    apiKey: 'demo-api-key',
    authDomain: 'demo-mymechanic.firebaseapp.com',
    projectId: 'demo-mymechanic',
    storageBucket: 'demo-mymechanic.appspot.com',
    messagingSenderId: '000000000000',
    appId: '1:000000000000:web:demo',
};
const firebaseConfig = demoMode ? demoFirebaseConfig : productionFirebaseConfig;
const demoEmulatorHost = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST ||
    (Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1');
const demoEmulatorAddress = demoEmulatorHost.includes(':') && !demoEmulatorHost.startsWith('[')
    ? `[${demoEmulatorHost}]`
    : demoEmulatorHost;

if (demoMode && !['localhost', '127.0.0.1', '::1', '10.0.2.2'].includes(demoEmulatorHost)) {
    throw new Error('Host emulatore non locale: modalità di collaudo interrotta.');
}

// Variabili globali
let app: FirebaseApp;
let auth: Auth;
let db: Firestore;
let storage: FirebaseStorage;
let functions: Functions;

// Inizializzazione
try {
    // Demo and production use distinct Firebase app names and configurations.
    const appName = demoMode ? 'mymecanich-test-locale' : '[DEFAULT]';
    const existingApp = getApps().find((candidate) => candidate.name === appName);
    if (!existingApp) {
        app = demoMode ? initializeApp(firebaseConfig, appName) : initializeApp(firebaseConfig);
        console.log('🔥 Firebase App inizializzata');
    } else {
        app = existingApp;
        console.log('🔥 Firebase App esistente recuperata');
    }

    // Demo auth is memory-only so each app restart starts with no signed-in test user.
    if (demoMode) {
        try {
            auth = initializeAuth(app, { persistence: inMemoryPersistence });
        } catch (error: any) {
            if (error?.code !== 'auth/already-initialized') throw error;
            auth = getAuth(app);
        }
    } else {
        auth = getAuth(app);
    }
    console.log(`🔥 Firebase Auth inizializzato per ${Platform.OS}`);

    // Inizializza Firestore e Storage
    db = getFirestore(app);
    storage = getStorage(app);
    functions = getFunctions(app, 'europe-west1');

    if (demoMode) {
        // Never allow an SDK fallback to the production Firebase endpoints.
        connectAuthEmulator(auth, `http://${demoEmulatorAddress}:9099`, { disableWarnings: true });
        connectFirestoreEmulator(db, demoEmulatorHost, 8080);
        connectStorageEmulator(storage, demoEmulatorHost, 9199);
        connectFunctionsEmulator(functions, demoEmulatorHost, 5001);
    }

    console.log(`✅ Firebase completamente inizializzato per ${Platform.OS}`);
} catch (error) {
    console.error('❌ Errore inizializzazione Firebase:', error);
    throw error;
}

// Helper per verificare se Firebase è pronto
export const isFirebaseReady = (): boolean => {
    return !!auth && !!db && !!storage;
};

// Helper per gestire errori auth
export const handleAuthError = (error: any): string => {
    const errorMessages: { [key: string]: string } = {
        'auth/network-request-failed': 'Errore di connessione. Verifica la tua connessione internet.',
        'auth/email-already-in-use': 'Email già registrata.',
        'auth/invalid-email': 'Email non valida.',
        'auth/weak-password': 'Password troppo debole (min. 6 caratteri).',
        'auth/user-not-found': 'Utente non trovato.',
        'auth/wrong-password': 'Password errata.',
        'auth/too-many-requests': 'Troppi tentativi. Riprova più tardi.',
        'auth/popup-blocked': 'Popup bloccato. Abilita i popup per questo sito.',
        'auth/invalid-credential': 'Credenziali non valide.',
    };

    return errorMessages[error?.code] || error?.message || 'Errore sconosciuto';
};

// Export
export { app, auth, db, storage, functions };
export const isWeb = Platform.OS === 'web';
export const isMobile = Platform.OS !== 'web';
export { demoMode };

export default { app, auth, db, storage, functions, isFirebaseReady, handleAuthError, isWeb, isMobile };
