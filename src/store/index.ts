// src/store/index.ts - Store Principale compatibile con Zustand 4.x
import create from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { auth } from '../services/firebase';
import { deviceSettingsOnly } from '../security/sessionEpoch';

// Storage adapter che usa localStorage per web e AsyncStorage per mobile
const getStorageAdapter = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        return createJSONStorage(() => window.localStorage);
    }
    return createJSONStorage(() => AsyncStorage);
};

// ====================================
// INTERFACCE E TIPI
// ====================================

export interface User {
    id: string;
    name: string;
    email: string;
    isLoggedIn: boolean;
    photoURL?: string;
    firstName?: string;
    lastName?: string;
    userType?: string;
    role?: string;
    profileComplete?: boolean;
    isMechanic?: boolean;
    phoneNumber?: string;
    emailVerified?: boolean;
    createdAt?: string;
    lastLoginAt?: string;
    // Dati specifici per meccanici
    workshopName?: string;
    workshopAddress?: string;
    vatNumber?: string;
    mechanicLicense?: string;
    loginProvider?: string;
    rating?: number;
    reviewsCount?: number;
    verified?: boolean;
}

export interface UserPreferences {
    theme: 'light' | 'dark' | 'auto';
    language: 'it' | 'en' | 'fr' | 'de';
    currency: 'EUR' | 'USD' | 'GBP';
    distanceUnit: 'km' | 'miles';
    fuelUnit: 'liters' | 'gallons';
    notifications: {
        maintenance: boolean;
        expenses: boolean;
        documents: boolean;
        reminders: boolean;
    };
    privacy: {
        shareData: boolean;
        analytics: boolean;
    };
}

export interface AppSettings {
    appVersion: string;
    lastUpdate?: string;
    firstLaunch?: boolean;
    onboardingCompleted?: boolean;
}

// ====================================
// INTERFACCIA DELLO STORE
// ====================================

interface StoreState {
    // === STATO UTENTE ===
    user: User | null;

    // === STATO DELL'APP ===
    darkMode: boolean;
    preferences: UserPreferences;
    appSettings: AppSettings;
    isLoading: boolean;
    error: string | null;

    // === ACTIONS PER UTENTE ===
    setUser: (user: User | null) => void;
    updateUser: (updates: Partial<User>) => void;

    // === ACTIONS PER L'APP ===
    setDarkMode: (darkMode: boolean) => void;
    updatePreferences: (preferences: Partial<UserPreferences>) => void;
    updateAppSettings: (settings: Partial<AppSettings>) => void;

    // === GESTIONE STATO ===
    setLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;
    clearError: () => void;

    // === RESET E PULIZIA ===
    resetStore: () => void;
    resetAppData: () => void;
    logout: () => void;
}

// ====================================
// VALORI DI DEFAULT
// ====================================

const defaultPreferences: UserPreferences = {
    theme: 'auto',
    language: 'it',
    currency: 'EUR',
    distanceUnit: 'km',
    fuelUnit: 'liters',
    notifications: {
        maintenance: true,
        expenses: true,
        documents: true,
        reminders: true,
    },
    privacy: {
        shareData: false,
        analytics: true,
    },
};

const defaultAppSettings: AppSettings = {
    appVersion: '1.0.0',
    firstLaunch: true,
    onboardingCompleted: false,
};

// ====================================
// CREAZIONE DELLO STORE (ZUSTAND 4.x)
// ====================================

export const useStore = create<StoreState>()(
    persist(
        (set, get) => ({
            // === STATO INIZIALE ===
            user: null,
            darkMode: false,
            preferences: defaultPreferences,
            appSettings: defaultAppSettings,
            isLoading: false,
            error: null,

            // === GESTIONE UTENTE ===
            setUser: (user) => {
                // Non accettare risultati di Login/Profile appartenenti a un altro UID.
                if (user && auth.currentUser?.uid !== user.id) return;
                set({
                    user,
                    error: null
                });
            },

            updateUser: (updates) => {
                const currentUser = get().user;
                if (currentUser && auth.currentUser?.uid === currentUser.id) {
                    set({
                        user: { ...currentUser, ...updates },
                        error: null
                    });
                }
            },

            // === GESTIONE TEMA E PREFERENZE ===
            setDarkMode: (darkMode) => {
                set({ darkMode });
                // Aggiorna anche nelle preferenze
                const currentPreferences = get().preferences;
                set({
                    preferences: {
                        ...currentPreferences,
                        theme: darkMode ? 'dark' : 'light',
                    },
                });
            },

            updatePreferences: (preferences) => {
                const currentPreferences = get().preferences;
                set({
                    preferences: { ...currentPreferences, ...preferences },
                    error: null,
                });
            },

            updateAppSettings: (settings) => {
                const currentSettings = get().appSettings;
                set({
                    appSettings: { ...currentSettings, ...settings },
                    error: null,
                });
            },

            // === GESTIONE STATO ===
            setLoading: (loading) => {
                set({ isLoading: loading });
            },

            setError: (error) => {
                set({ error });
            },

            clearError: () => {
                set({ error: null });
            },

            // === RESET E PULIZIA ===
            resetStore: () => {
                set({
                    user: null,
                    darkMode: false,
                    preferences: defaultPreferences,
                    appSettings: { ...defaultAppSettings, firstLaunch: false },
                    isLoading: false,
                    error: null,
                });
            },

            resetAppData: () => {
                console.log('🗑️ Store: Resetting app data (keeping user logged in)');
                // Reset solo i dati dell'app, mantiene l'utente loggato
                set({
                    preferences: defaultPreferences,
                    appSettings: { ...get().appSettings, lastUpdate: new Date().toISOString() },
                    isLoading: false,
                    error: null,
                });
            },

            logout: () => {
                console.log('🚪 Store: Logging out user');
                set({
                    user: null,
                    isLoading: false,
                    error: null,
                });
            },
        }),
        {
            name: 'auto-manager-storage',
            storage: getStorageAdapter(),

            // Le sessioni restano responsabilità di Firebase Auth. Conserviamo
            // soltanto le impostazioni del dispositivo, mai i dati del profilo.
            partialize: (state) => ({
                darkMode: state.darkMode,
                preferences: state.preferences,
                appSettings: state.appSettings,
            }),

            version: 4,
            // Rimuove lo user dalle copie persistite nelle versioni precedenti.
            migrate: (persistedState) => deviceSettingsOnly(persistedState, {
                darkMode: false,
                preferences: defaultPreferences,
                appSettings: defaultAppSettings,
            }),
            // Non reidratare mai l'utente, anche se un salvataggio preesistente
            // è stato creato prima della migrazione o ha campi inattesi.
            merge: (persistedState, currentState) => ({
                ...currentState,
                ...deviceSettingsOnly(persistedState, currentState),
            }),

        }
    )
);

// ====================================
// HOOKS DI UTILITÀ
// ====================================

// Hook per accesso rapido all'utente
export const useUser = () => {
    const { user } = useStore();
    return user;
};

// Hook per accesso rapido al tema
export const useTheme = () => {
    const { darkMode } = useStore();
    return {
        darkMode,
        colors: {
            background: darkMode ? '#111827' : '#f3f4f6',
            cardBackground: darkMode ? '#1f2937' : '#ffffff',
            text: darkMode ? '#ffffff' : '#000000',
            textSecondary: darkMode ? '#9ca3af' : '#6b7280',
            border: darkMode ? '#374151' : '#e5e7eb',
            primary: '#3b82f6',
            success: '#10b981',
            warning: '#f59e0b',
            error: '#ef4444',
        },
    };
};

// Hook per preferenze
export const usePreferences = () => {
    const { preferences } = useStore();
    return preferences;
};