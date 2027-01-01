import { randomUUID } from 'node:crypto';
import { deleteApp, initializeApp } from 'firebase/app';
import {
    connectAuthEmulator,
    createUserWithEmailAndPassword,
    deleteUser,
    initializeAuth,
    inMemoryPersistence,
} from 'firebase/auth';
import { connectFirestoreEmulator, deleteDoc, doc, getDoc, getFirestore, setDoc } from 'firebase/firestore';
import { connectStorageEmulator, deleteObject, getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';

const projectId = 'demo-mymechanic';
const app = initializeApp({
    apiKey: 'demo-api-key',
    authDomain: `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: `${projectId}.appspot.com`,
    messagingSenderId: '000000000000',
    appId: '1:000000000000:web:demo-smoke',
}, `demo-smoke-${randomUUID()}`);

const auth = initializeAuth(app, { persistence: inMemoryPersistence });
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });

const db = getFirestore(app);
connectFirestoreEmulator(db, '127.0.0.1', 8080);

const storage = getStorage(app);
connectStorageEmulator(storage, '127.0.0.1', 9199);

let user;
let storageRef;
let userRef;
try {
    const email = `smoke-${randomUUID()}@example.invalid`;
    const result = await createUserWithEmailAndPassword(auth, email, 'Synthetic-Test-Password-123!');
    user = result.user;

    userRef = doc(db, 'users', user.uid);
    await setDoc(userRef, { uid: user.uid, email, userType: 'user', role: 'owner', firstName: 'Test', lastName: 'Locale' });
    const userSnapshot = await getDoc(userRef);
    if (!userSnapshot.exists() || userSnapshot.data().email !== email) {
        throw new Error('Firestore emulator smoke check failed.');
    }

    storageRef = ref(storage, `profile_photos/smoke-${user.uid}.txt`);
    await uploadBytes(storageRef, new Blob(['synthetic emulator smoke'], { type: 'text/plain' }));
    const downloadUrl = await getDownloadURL(storageRef);
    if (!downloadUrl.startsWith('http://127.0.0.1:9199/')) {
        throw new Error('Storage emulator returned a non-loopback URL.');
    }

    const downloaded = await fetch(downloadUrl);
    if (!downloaded.ok || (await downloaded.text()) !== 'synthetic emulator smoke') {
        throw new Error('Storage emulator download smoke check failed.');
    }

    console.log('PASS Auth, Firestore, and Storage are reachable on local emulators with synthetic data.');
} finally {
    if (storageRef) await deleteObject(storageRef).catch(() => undefined);
    if (userRef) await deleteDoc(userRef).catch(() => undefined);
    if (user) await deleteUser(user).catch(() => undefined);
    await deleteApp(app);
}
