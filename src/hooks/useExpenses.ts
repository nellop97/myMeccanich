import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { auth, db } from '../services/firebase';
import { useAuth } from './useAuth';
import { isOwnedActiveVehicle, normalizeExpenseRecords, type NormalizedExpense } from '../utils/expenseData';

interface ExpenseVehicle {
  id: string;
  make: string;
  model: string;
  licensePlate: string;
}

interface ExpenseState {
  uid: string | null;
  status: 'loading' | 'ready' | 'error' | 'signedOut';
  expenses: NormalizedExpense[];
  vehicles: ExpenseVehicle[];
  excludedCount: number;
}

const emptyState = (uid: string | null, status: ExpenseState['status']): ExpenseState =>
  ({ uid, status, expenses: [], vehicles: [], excludedCount: 0 });

export const useExpenses = () => {
  const { user, initializing } = useAuth();
  const uid = user?.uid && auth.currentUser?.uid === user.uid ? user.uid : null;
  const [state, setState] = useState<ExpenseState>(() => emptyState(null, 'loading'));
  const [refreshVersion, setRefreshVersion] = useState(0);
  const reload = useCallback(() => setRefreshVersion(version => version + 1), []);

  useFocusEffect(useCallback(() => {
    if (!uid || auth.currentUser?.uid !== uid) return;
    let active = true;
    const isCurrent = () => active && auth.currentUser?.uid === uid;

    const load = async () => {
      setState(emptyState(uid, 'loading'));
      try {
        // Ogni spesa letta appartiene all'utente autenticato. I filtri veicolo/periodo
        // sono locali: una singola query include sia vehicleId sia carId legacy.
        const [expenseSnapshot, canonicalVehicles, legacyVehicles] = await Promise.all([
          getDocs(query(collection(db, 'expenses'), where('userId', '==', uid))),
          getDocs(query(collection(db, 'vehicles'), where('ownerId', '==', uid))),
          getDocs(query(collection(db, 'vehicles'), where('userId', '==', uid))),
        ]);
        if (!isCurrent()) return;

        const { expenses, excludedCount } = normalizeExpenseRecords(
          expenseSnapshot.docs.map(item => ({ ...item.data(), id: item.id })),
          uid,
        );
        const vehicleMap = new Map<string, ExpenseVehicle>();
        for (const item of [...canonicalVehicles.docs, ...legacyVehicles.docs]) {
          const data = item.data();
          if (!isOwnedActiveVehicle(data, uid)) continue;
          vehicleMap.set(item.id, {
            id: item.id,
            make: typeof data.make === 'string' ? data.make : '',
            model: typeof data.model === 'string' ? data.model : '',
            licensePlate: typeof data.licensePlate === 'string' ? data.licensePlate : '',
          });
        }
        const vehicles = [...vehicleMap.values()];
        setState({ uid, status: 'ready', expenses, vehicles, excludedCount });
      } catch {
        if (isCurrent()) setState(emptyState(uid, 'error'));
      }
    };
    void load();
    // Una lettura avviata in un altro focus/account non può pubblicare i risultati.
    return () => { active = false; };
  }, [uid, refreshVersion]));

  const visibleState = uid && state.uid === uid
    ? state
    : emptyState(uid, uid || initializing ? 'loading' : 'signedOut');
  return { ...visibleState, reload };
};
