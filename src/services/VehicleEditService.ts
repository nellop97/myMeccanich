import { doc, getDocFromServer, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import type { captureUserSession } from '../security/sessionGuard';
import {
  canEditOwnedVehicle, hasVehicleEditConflict, planVehicleEdits, vehicleEditFields,
  type VehicleEditFields,
} from '../utils/vehicleEdit';

type Session = ReturnType<typeof captureUserSession>;
export class VehicleEditError extends Error {
  constructor(public readonly code: 'unavailable' | 'conflict' | 'validation') {
    super(code);
    this.name = 'VehicleEditError';
  }
}

export const loadVehicleForEdit = async (vehicleId: string, session: Session) => {
  session.assertCurrent();
  const snapshot = await getDocFromServer(doc(db, 'vehicles', vehicleId));
  session.assertCurrent();
  const data = snapshot.data();
  if (!snapshot.exists() || !data || !session.uid || !canEditOwnedVehicle(data, session.uid)) {
    throw new VehicleEditError('unavailable');
  }
  return {
    original: vehicleEditFields(data),
    licensePlate: typeof data.licensePlate === 'string' ? data.licensePlate : '',
  };
};

// Non crea documenti: la transazione rivalida proprietario, stato del veicolo
// e i soli campi modificati, anche se Firestore ripete automaticamente il callback.
export const saveVehicleEdits = async (
  vehicleId: string,
  original: VehicleEditFields,
  draft: VehicleEditFields,
  session: Session,
): Promise<void> => {
  session.assertCurrent();
  const { patch, errors } = planVehicleEdits(original, draft);
  if (Object.keys(errors).length) throw new VehicleEditError('validation');
  if (!Object.keys(patch).length) return;
  const vehicleRef = doc(db, 'vehicles', vehicleId);
  await runTransaction(db, async transaction => {
    session.assertCurrent();
    const snapshot = await transaction.get(vehicleRef);
    session.assertCurrent();
    const data = snapshot.data();
    if (!snapshot.exists() || !data || !session.uid || !canEditOwnedVehicle(data, session.uid)) {
      throw new VehicleEditError('unavailable');
    }
    if (hasVehicleEditConflict(original, data, patch)) throw new VehicleEditError('conflict');
    session.assertCurrent();
    transaction.update(vehicleRef, { ...patch, updatedAt: serverTimestamp() });
  });
  session.assertCurrent();
};
