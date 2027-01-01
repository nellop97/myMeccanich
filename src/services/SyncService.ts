// src/services/SyncService.ts
import { onSnapshot, doc } from 'firebase/firestore';
import { db } from './firebase';

export class SyncService {
  static subscribeToUserCars(userId: string, callback: (cars: any[]) => void) {
    return onSnapshot(doc(db, 'users', userId), (doc) => {
      if (doc.exists()) {
        callback(doc.data().cars || []);
      }
    });
  }

  static async updateCar(userId: string, carId: string, data: any) {
    // Update logic
  }
}
