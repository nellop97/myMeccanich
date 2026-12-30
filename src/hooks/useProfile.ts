// src/hooks/useProfile.ts
/**
 * Hook personalizzato per gestire il profilo utente
 * Supporta lettura, aggiornamento, upload foto e gestione dati Firebase
 */

import { useState, useEffect, useCallback } from 'react';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { updateProfile } from 'firebase/auth';
import { db, auth, storage } from '../services/firebase';
import { useStore } from '../store';
import { captureUserSession } from '../security/sessionGuard';

export interface UserProfile {
    uid: string;
    email: string;
    firstName: string;
    lastName: string;
    name: string;
    phone?: string;
    photoURL?: string;
    userType: 'user' | 'mechanic';
    emailVerified: boolean;
    profileComplete: boolean;
    createdAt: any;
    updatedAt: any;

    // Campi specifici per meccanici
    workshopName?: string;
    address?: string;
    vatNumber?: string;
    mechanicLicense?: string;
    rating?: number;
    reviewsCount?: number;
    verified?: boolean;
}

export interface ProfileUpdateData {
    firstName?: string;
    lastName?: string;
    phone?: string;
    photoURL?: string;

    // Campi per meccanici
    workshopName?: string;
    address?: string;
    vatNumber?: string;
    mechanicLicense?: string;
}

export const useProfile = () => {
    const { user: storeUser, setUser } = useStore();
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);
    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Carica il profilo da Firebase
    const loadProfile = useCallback(async () => {
        const session = captureUserSession();
        if (!session.isCurrent() || !session.uid) {
            setProfile(null);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError(null);

            const userDoc = await getDoc(doc(db, 'users', session.uid));
            if (!session.isCurrent()) return;

            if (userDoc.exists()) {
                const data = userDoc.data() as UserProfile;
                setProfile(data);
            } else {
                setError('Profilo non trovato');
            }
        } catch (err) {
            if (!session.isCurrent()) return;
            console.error('Errore caricamento profilo:', err);
            setError('Impossibile caricare il profilo');
        } finally {
            if (session.isCurrent()) setLoading(false);
        }
    }, []);

    // Aggiorna il profilo
    const updateProfileData = useCallback(async (updates: ProfileUpdateData) => {
        const session = captureUserSession();
        const firebaseUser = auth.currentUser;
        if (!firebaseUser || !session.isCurrent()) throw new Error('Utente non autenticato');

        try {
            setUpdating(true);
            setError(null);

            const userRef = doc(db, 'users', firebaseUser.uid);

            // Serializza i dati (solo primitivi: string, number, boolean)
            const serializedUpdates: Record<string, any> = {};

            Object.keys(updates).forEach(key => {
                const value = (updates as any)[key];
                // Accetta solo valori primitivi
                if (
                    typeof value === 'string' ||
                    typeof value === 'number' ||
                    typeof value === 'boolean' ||
                    value === null ||
                    value === undefined
                ) {
                    serializedUpdates[key] = value;
                }
            });

            // Se cambiano firstName o lastName, aggiorna anche name
            let fullName: string | undefined;
            if (updates.firstName || updates.lastName) {
                const currentFirstName = updates.firstName || profile?.firstName || '';
                const currentLastName = updates.lastName || profile?.lastName || '';
                fullName = `${currentFirstName} ${currentLastName}`.trim();
                serializedUpdates.name = fullName;
            }

            // Aggiorna Firestore con timestamp server-side
            await updateDoc(userRef, {
                ...serializedUpdates,
                updatedAt: serverTimestamp(),
            });

            // Aggiorna solo l'account per cui l'operazione è iniziata.
            session.assertCurrent();
            if (fullName) {
                await updateProfile(firebaseUser, {
                    displayName: fullName,
                });
            }

            session.assertCurrent();
            // Ricarica il profilo
            await loadProfile();
            session.assertCurrent();

            // Aggiorna lo store con dati serializzati
            if (storeUser) {
                setUser({
                    ...storeUser,
                    ...serializedUpdates,
                });
            }

            return true;
        } catch (err) {
            console.error('Errore aggiornamento profilo:', err);
            if (session.isCurrent()) setError('Impossibile aggiornare il profilo');
            throw err;
        } finally {
            if (session.isCurrent()) setUpdating(false);
        }
    }, [profile, storeUser, setUser, loadProfile]);

    // Upload foto profilo
    const uploadProfilePhoto = useCallback(async (uri: string): Promise<string> => {
        const session = captureUserSession();
        const firebaseUser = auth.currentUser;
        if (!firebaseUser || !session.isCurrent()) throw new Error('Utente non autenticato');

        try {
            setUploadingPhoto(true);
            setError(null);

            // Converti URI in Blob
            const response = await fetch(uri);
            const blob = await response.blob();
            session.assertCurrent();

            // Upload su Firebase Storage
            const filename = `profile_${firebaseUser.uid}_${Date.now()}.jpg`;
            const storageRef = ref(storage, `profile_photos/${filename}`);

            await uploadBytes(storageRef, blob);
            session.assertCurrent();
            const downloadURL = await getDownloadURL(storageRef);
            session.assertCurrent();

            // Aggiorna il profilo con la nuova URL
            await updateProfileData({ photoURL: downloadURL });

            return downloadURL;
        } catch (err) {
            console.error('Errore upload foto:', err);
            if (session.isCurrent()) setError('Impossibile caricare la foto');
            throw err;
        } finally {
            if (session.isCurrent()) setUploadingPhoto(false);
        }
    }, [updateProfileData]);

    // Verifica se il profilo è completo
    const isProfileComplete = useCallback(() => {
        if (!profile) return false;

        const basicComplete = !!(
            profile.firstName &&
            profile.lastName &&
            profile.email &&
            profile.phone
        );

        if (profile.userType === 'mechanic') {
            return basicComplete && !!(
                profile.workshopName &&
                profile.address &&
                profile.vatNumber
            );
        }

        return basicComplete;
    }, [profile]);

    // Carica il profilo all'avvio
    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    return {
        profile,
        loading,
        updating,
        uploadingPhoto,
        error,
        loadProfile,
        updateProfile: updateProfileData,
        uploadProfilePhoto,
        isProfileComplete: isProfileComplete(),
    };
};