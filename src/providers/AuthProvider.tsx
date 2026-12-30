// src/providers/AuthProvider.tsx
import React from 'react';
import { useAuthSync, useUser } from '../hooks/useAuthSync';

interface AuthProviderProps {
    children: React.ReactNode;
}

// Alias per compatibilità: la sorgente condivisa sincronizza già lo store.
export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
    useAuthSync();
    return <>{children}</>;
};

export const useCurrentUser = useUser;
