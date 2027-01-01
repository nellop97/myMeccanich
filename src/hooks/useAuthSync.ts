// La sincronizzazione è ora eseguita una sola volta nella sorgente useAuth.
import { useAuth } from './useAuth';
import { useStore } from '../store';
import { buildUserDisplayName } from '../utils/authUtils';

export const useAuthSync = () => {
    const { user: authUser, loading, initializing } = useAuth();
    const stored = useStore(state => state.user);
    const user = authUser && stored?.id === authUser.uid ? stored : null;

    return {
        user,
        authUser,
        loading: loading || initializing,
        isAuthenticated: !!user?.isLoggedIn,
        isInitializing: initializing,
    };
};

// Tutti i percorsi di logout, inclusi quelli che usano direttamente useAuth,
// convergono nella transizione di sessione della sorgente Firebase.
export const useLogout = () => {
    const { signOut } = useAuth();
    return {
        logout: async () => {
            await signOut();
            return true;
        },
    };
};

export const useUser = () => {
    const { user, authUser, loading, isAuthenticated } = useAuthSync();

    return {
        user,
        authUser,
        loading,
        isAuthenticated,
        displayName: user?.name || (authUser ? buildUserDisplayName(authUser) : 'Utente'),
    };
};
