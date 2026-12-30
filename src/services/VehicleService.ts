// =====================================================
// 2. SERVIZI FIREBASE
// =====================================================
// src/services/VehicleService.ts

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  DocumentData,
  serverTimestamp,
  onSnapshot,
  Unsubscribe
} from 'firebase/firestore';
import { 
  ref, 
  uploadBytes, 
  getDownloadURL, 
  deleteObject 
} from 'firebase/storage';
import { db, storage } from './firebase';
import { captureUserSession } from '../security/sessionGuard';
import { Vehicle, VehicleImage, PrivacySettings } from '../types/database.types';

export class VehicleService {
  private static instance: VehicleService;
  private vehiclesCollection = 'vehicles';
  private cacheTimeout = 5 * 60 * 1000; // 5 minuti
  private cache = new Map<string, { data: Vehicle; timestamp: number }>();

  private subscriptions = new Set<Unsubscribe>();

  private constructor() {}

  // Chiamato dal confine di sessione prima di caricare l'account successivo.
  clearCache() {
    this.cache.clear();
    this.subscriptions.forEach(unsubscribe => unsubscribe());
    this.subscriptions.clear();
  }

  static getInstance(): VehicleService {
    if (!VehicleService.instance) {
      VehicleService.instance = new VehicleService();
    }
    return VehicleService.instance;
  }

  // Ottieni veicolo per ID con cache
  async getVehicle(vehicleId: string, forceRefresh = false): Promise<Vehicle | null> {
    const session = captureUserSession();
    session.assertCurrent();
    const cacheKey = `${session.uid}:${vehicleId}`;
    try {
      // Controlla cache
      if (!forceRefresh) {
        const cached = this.cache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
          return cached.data;
        }
      }

      const docRef = doc(db, this.vehiclesCollection, vehicleId);
      const docSnap = await getDoc(docRef);
      session.assertCurrent();

      if (!docSnap.exists()) {
        return null;
      }

      const vehicle = { 
        id: docSnap.id, 
        ...docSnap.data() 
      } as Vehicle;

      // Aggiorna cache
      this.cache.set(cacheKey, { 
        data: vehicle, 
        timestamp: Date.now() 
      });

      return vehicle;
    } catch (error) {
      console.error('Error getting vehicle:', error);
      throw error;
    }
  }

  // Ottieni tutti i veicoli dell'utente
  async getUserVehicles(userId: string): Promise<Vehicle[]> {
    const session = captureUserSession();
    session.assertCurrent(userId);
    try {
      const q = query(
        collection(db, this.vehiclesCollection),
        where('ownerId', '==', userId)
      );

      const querySnapshot = await getDocs(q);
      session.assertCurrent();
      const toTime = (value: any) => value?.toMillis?.() ?? 0;
      // Ordinamento sul dispositivo: così la lista non dipende da un indice composito
      const vehicles = querySnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as Vehicle))
        .sort((a, b) => toTime((b as any).updatedAt) - toTime((a as any).updatedAt));

      // I veicoli eliminati restano salvati come non attivi; a parità di targa
      // vale il più recente, così i doppi salvataggi non compaiono due volte
      const seenPlates = new Set<string>();
      return vehicles.filter(vehicle => {
        if ((vehicle as any).isActive === false) return false;

        const plate = vehicle.licensePlate?.trim().toUpperCase();
        if (!plate) return true;
        if (seenPlates.has(plate)) return false;

        seenPlates.add(plate);
        return true;
      });
    } catch (error) {
      console.error('Error getting user vehicles:', error);
      throw error;
    }
  }

  // Crea nuovo veicolo
  async createVehicle(vehicleData: Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const session = captureUserSession();
    session.assertCurrent();
    try {
      const docRef = doc(collection(db, this.vehiclesCollection));
      
      const vehicle = {
        ...vehicleData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        maintenanceCount: 0,
        documentsCount: 0,
        privacySettings: this.getDefaultPrivacySettings()
      };

      await setDoc(docRef, vehicle);
      session.assertCurrent();
      return docRef.id;
    } catch (error) {
      console.error('Error creating vehicle:', error);
      throw error;
    }
  }

  // Aggiorna veicolo
  async updateVehicle(vehicleId: string, updates: Partial<Vehicle>): Promise<void> {
    const session = captureUserSession();
    session.assertCurrent();
    try {
      const docRef = doc(db, this.vehiclesCollection, vehicleId);
      
      await updateDoc(docRef, {
        ...updates,
        updatedAt: serverTimestamp()
      });

      // Invalida cache
      session.assertCurrent();
      this.cache.delete(`${session.uid}:${vehicleId}`);
    } catch (error) {
      console.error('Error updating vehicle:', error);
      throw error;
    }
  }

  // Aggiorna privacy settings
  async updatePrivacySettings(
    vehicleId: string, 
    settings: PrivacySettings
  ): Promise<void> {
    try {
      await this.updateVehicle(vehicleId, { privacySettings: settings });
    } catch (error) {
      console.error('Error updating privacy settings:', error);
      throw error;
    }
  }

  // Upload immagine veicolo
  async uploadVehicleImage(
    vehicleId: string, 
    imageUri: string, 
    isMain = false
  ): Promise<VehicleImage> {
    const session = captureUserSession();
    session.assertCurrent();
    try {
      const response = await fetch(imageUri);
      const blob = await response.blob();
      session.assertCurrent();
      
      const imageId = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const storageRef = ref(storage, `vehicles/${vehicleId}/${imageId}`);
      
      await uploadBytes(storageRef, blob);
      session.assertCurrent();
      const url = await getDownloadURL(storageRef);
      session.assertCurrent();
      
      const image: VehicleImage = {
        id: imageId,
        url,
        uploadedAt: new Date(),
        isMain
      };

      // Aggiorna veicolo con nuova immagine
      const vehicle = await this.getVehicle(vehicleId);
      session.assertCurrent();
      if (vehicle) {
        const images = [...(vehicle.images || []), image];
        await this.updateVehicle(vehicleId, {
          images,
          ...(isMain && { mainImageUrl: url })
        });
      }

      return image;
    } catch (error) {
      console.error('Error uploading image:', error);
      throw error;
    }
  }

  // Listener real-time per un veicolo
  subscribeToVehicle(
    vehicleId: string, 
    callback: (vehicle: Vehicle | null) => void
  ): Unsubscribe {
    const session = captureUserSession();
    if (!session.isCurrent()) return () => {};
    const docRef = doc(db, this.vehiclesCollection, vehicleId);
    const cacheKey = `${session.uid}:${vehicleId}`;

    const unsubscribe = onSnapshot(docRef, (doc) => {
      if (!session.isCurrent()) return;
      if (doc.exists()) {
        const vehicle = { id: doc.id, ...doc.data() } as Vehicle;
        this.cache.set(cacheKey, { data: vehicle, timestamp: Date.now() });
        callback(vehicle);
      } else {
        this.cache.delete(cacheKey);
        callback(null);
      }
    });
    this.subscriptions.add(unsubscribe);
    return () => {
      if (this.subscriptions.delete(unsubscribe)) unsubscribe();
    };
  }

  // Privacy settings di default
  private getDefaultPrivacySettings(): PrivacySettings {
    return {
      showPersonalInfo: true,
      showMileage: true,
      showMaintenanceHistory: true,
      showMaintenanceDetails: false,
      showCosts: false,
      showMechanics: false,
      showDocuments: false,
      showPhotos: true,
      allowDataTransfer: false,
      requirePinForTransfer: true
    };
  }
}