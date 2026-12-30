// src/store/workshopStore.ts
// Store per gestione officina - FIXED serverTimestamp in arrays

import { scopeStore } from '../security/sessionGuard';
import { create } from 'zustand';
import {
    collection,
    addDoc,
    updateDoc,
    getDoc,
    getDocs,
    doc,
    query,
    where,
    orderBy,
    limit,
    serverTimestamp,
    Timestamp,
} from 'firebase/firestore';
import { db } from '../services/firebase';
import type { PartOrigin, PartSource } from '../types/inventory.types';
import { toStoredPart, toStoredRepair } from '../utils/firestoreData';

export interface WorkshopCar {
    id: string;
    workshopId: string;
    make: string;
    model: string;
    year: string;
    licensePlate: string;
    vin?: string;
    color?: string;
    mileage?: number;
    owner: string;
    ownerId: string;
    ownerEmail: string;
    ownerPhone?: string;
    entryDate: string;
    isActive: boolean;
    repairs: Repair[];
    createdAt: any;
    updatedAt: any;
}

export interface Repair {
    id: string;
    description: string;
    scheduledDate: string;
    scheduledTime?: string;
    bookingId?: string;
    deliveryDate?: string;
    totalCost: number;
    laborCost: number;
    estimatedHours: number;
    actualHours?: number;
    status: 'pending' | 'in_progress' | 'ready' | 'completed' | 'cancelled';
    parts: RepairPart[];
    subtotal?: number;
    vatAmount?: number;
    photos?: { url: string; kind: 'work' | 'part'; name: string }[];
    invoiceId?: string;
    completedAt?: string;
    notes?: string;
    mechanicId: string;
    createdAt: string; // ⚠️ CHANGED: ISO string invece di serverTimestamp
    updatedAt: string; // ⚠️ CHANGED: ISO string invece di serverTimestamp
}

export interface RepairPart {
    id: string;
    name: string;
    quantity: number;
    unitPrice: number;
    unitCost: number; // Alias per unitPrice
    totalPrice: number;
    supplier?: string;
    partNumber?: string;
    brand?: string;
    category?: 'ricambio' | 'fluido' | 'consumabile' | 'accessorio';
    // workshopCars è leggibile dal cliente: mai aggiungere qui costo d'acquisto o fornitore di magazzino
    inventoryItemId?: string;
    source?: PartSource;
    origin?: PartOrigin;
    photoUrl?: string;
    serialNumber?: string;
}

// Alias per compatibilità
export type Part = RepairPart;

export interface Appointment {
    id: string;
    workshopId: string;
    carId?: string;
    customerId: string;
    customerName: string;
    customerPhone?: string;
    customerEmail: string;
    scheduledDate: string;
    scheduledTime?: string;
    estimatedDuration?: number;
    description: string;
    status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
    notes?: string;
    createdAt: any;
    updatedAt: any;
}

interface WorkshopState {
    cars: WorkshopCar[];
    appointments: Appointment[];
    isLoading: boolean;
    error: string | null;

    // Cars
    fetchCars: (workshopId: string) => Promise<void>;
    addCar: (workshopId: string, carData: Omit<WorkshopCar, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
    updateCar: (carId: string, updates: Partial<WorkshopCar>) => Promise<void>;
    deleteCar: (carId: string) => Promise<void>;

    // Appointments
    fetchAppointments: (workshopId: string) => Promise<void>;
    addAppointment: (workshopId: string, appointmentData: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
    updateAppointment: (appointmentId: string, updates: Partial<Appointment>) => Promise<void>;
    deleteAppointment: (appointmentId: string) => Promise<void>;

    // Repairs
    addRepair: (carId: string, repairData: Omit<Repair, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
    updateRepair: (carId: string, repairId: string, updates: Partial<Repair>) => Promise<void>;
    deleteRepair: (carId: string, repairId: string) => Promise<void>;

    // Parts
    addPartToRepair: (carId: string, repairId: string, part: Omit<RepairPart, 'id'>) => Promise<void>;
    updateRepairPart: (carId: string, repairId: string, partId: string, updates: Partial<RepairPart>) => Promise<void>;
    deleteRepairPart: (carId: string, repairId: string, partId: string) => Promise<void>;

    // Selectors
    getCarById: (carId: string) => WorkshopCar | undefined;
    getRepairDetails: (carId: string, repairId: string) => Repair | undefined;

    // Utilities
    clearError: () => void;
    reset: () => void;
}

export const useWorkshopStore = create<WorkshopState>((set, get) => ({
    cars: [],
    appointments: [],
    isLoading: false,
    error: null,

    // Fetch Cars
    fetchCars: async (workshopId: string) => {
        const { session, commit } = scopeStore(set, get);
        if (!session.isCurrent(workshopId)) return;
        commit({ isLoading: true, error: null });
        try {
            const carsRef = collection(db, 'workshopCars');
            const q = query(
                carsRef,
                where('workshopId', '==', workshopId),
                where('isActive', '==', true),
                orderBy('entryDate', 'desc')
            );

            const snapshot = await getDocs(q);
            const cars = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as WorkshopCar[];

            commit({ cars, isLoading: false });
        } catch (error: any) {
            console.error('Error fetching cars:', error);
            commit({ error: error.message, isLoading: false });
        }
    },

    // Add Car
    addCar: async (workshopId: string, carData: Omit<WorkshopCar, 'id' | 'createdAt' | 'updatedAt'>) => {
        const { session, commit, read } = scopeStore(set, get);
        session.assertCurrent(workshopId);
        commit({ isLoading: true, error: null });
        try {
            const carsRef = collection(db, 'workshopCars');
            const docRef = await addDoc(carsRef, {
                ...carData,
                workshopId,
                isActive: true,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });

            await read().fetchCars(workshopId);
            commit({ isLoading: false });
            return docRef.id;
        } catch (error: any) {
            console.error('Error adding car:', error);
            commit({ error: error.message, isLoading: false });
            throw error;
        }
    },

    // Update Car
    updateCar: async (carId: string, updates: Partial<WorkshopCar>) => {
        const { session, commit, read } = scopeStore(set, get);
        session.assertCurrent();
        commit({ isLoading: true, error: null });
        try {
            const carRef = doc(db, 'workshopCars', carId);
            await updateDoc(carRef, {
                ...updates,
                updatedAt: serverTimestamp()
            });

            const carDoc = await getDoc(carRef);
            session.assertCurrent();
            if (carDoc.exists()) {
                const workshopId = carDoc.data().workshopId;
                await read().fetchCars(workshopId);
            }

            commit({ isLoading: false });
        } catch (error: any) {
            console.error('Error updating car:', error);
            commit({ error: error.message, isLoading: false });
            throw error;
        }
    },

    // Delete Car (soft delete)
    deleteCar: async (carId: string) => {
        const { session, commit, read } = scopeStore(set, get);
        session.assertCurrent();
        commit({ isLoading: true, error: null });
        try {
            const carRef = doc(db, 'workshopCars', carId);
            await updateDoc(carRef, {
                isActive: false,
                updatedAt: serverTimestamp()
            });

            const carDoc = await getDoc(carRef);
            session.assertCurrent();
            if (carDoc.exists()) {
                const workshopId = carDoc.data().workshopId;
                await read().fetchCars(workshopId);
            }

            commit({ isLoading: false });
        } catch (error: any) {
            console.error('Error deleting car:', error);
            commit({ error: error.message, isLoading: false });
            throw error;
        }
    },

    // Fetch Appointments
    fetchAppointments: async (workshopId: string) => {
        const { session, commit } = scopeStore(set, get);
        if (!session.isCurrent(workshopId)) return;
        commit({ isLoading: true, error: null });
        try {
            const appointmentsRef = collection(db, 'appointments');
            const q = query(
                appointmentsRef,
                where('workshopId', '==', workshopId),
                orderBy('scheduledDate', 'desc'),
                limit(50)
            );

            const snapshot = await getDocs(q);
            const appointments = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as Appointment[];

            commit({ appointments, isLoading: false });
        } catch (error: any) {
            console.error('Error fetching appointments:', error);
            commit({ error: error.message, isLoading: false });
        }
    },

    // Add Appointment
    addAppointment: async (workshopId: string, appointmentData: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt'>) => {
        const { session, commit, read } = scopeStore(set, get);
        session.assertCurrent(workshopId);
        commit({ isLoading: true, error: null });
        try {
            const appointmentsRef = collection(db, 'appointments');
            const docRef = await addDoc(appointmentsRef, {
                ...appointmentData,
                workshopId,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });

            await read().fetchAppointments(workshopId);
            commit({ isLoading: false });
            return docRef.id;
        } catch (error: any) {
            console.error('Error adding appointment:', error);
            commit({ error: error.message, isLoading: false });
            throw error;
        }
    },

    // Update Appointment
    updateAppointment: async (appointmentId: string, updates: Partial<Appointment>) => {
        const { session, commit, read } = scopeStore(set, get);
        session.assertCurrent();
        commit({ isLoading: true, error: null });
        try {
            const appointmentRef = doc(db, 'appointments', appointmentId);
            await updateDoc(appointmentRef, {
                ...updates,
                updatedAt: serverTimestamp()
            });

            const appointmentDoc = await getDoc(appointmentRef);
            session.assertCurrent();
            if (appointmentDoc.exists()) {
                const workshopId = appointmentDoc.data().workshopId;
                await read().fetchAppointments(workshopId);
            }

            commit({ isLoading: false });
        } catch (error: any) {
            console.error('Error updating appointment:', error);
            commit({ error: error.message, isLoading: false });
            throw error;
        }
    },

    // Delete Appointment
    deleteAppointment: async (appointmentId: string) => {
        const { session, commit, read } = scopeStore(set, get);
        session.assertCurrent();
        commit({ isLoading: true, error: null });
        try {
            const appointmentRef = doc(db, 'appointments', appointmentId);
            const appointmentDoc = await getDoc(appointmentRef);
            session.assertCurrent();

            if (appointmentDoc.exists()) {
                const workshopId = appointmentDoc.data().workshopId;

                await updateDoc(appointmentRef, {
                    status: 'cancelled',
                    updatedAt: serverTimestamp()
                });

                await read().fetchAppointments(workshopId);
            }

            commit({ isLoading: false });
        } catch (error: any) {
            console.error('Error deleting appointment:', error);
            commit({ error: error.message, isLoading: false });
            throw error;
        }
    },

    // ⚠️ FIXED: Add Repair - usa ISO string invece di serverTimestamp negli array
    addRepair: async (carId: string, repairData: Omit<Repair, 'id' | 'createdAt' | 'updatedAt'>) => {
        const { session, commit, read } = scopeStore(set, get);
        session.assertCurrent();
        commit({ isLoading: true, error: null });
        try {
            const carRef = doc(db, 'workshopCars', carId);
            const carDoc = await getDoc(carRef);
            session.assertCurrent();

            if (!carDoc.exists()) {
                throw new Error('Car not found');
            }

            const car = carDoc.data() as WorkshopCar;
            const now = new Date().toISOString();

            const newRepair: Repair = {
                ...repairData,
                id: `repair_${Date.now()}`,
                createdAt: now, // ✅ ISO string invece di serverTimestamp
                updatedAt: now, // ✅ ISO string invece di serverTimestamp
            };

            const updatedRepairs = [...(car.repairs || []), newRepair];

            await updateDoc(carRef, {
                repairs: updatedRepairs,
                updatedAt: serverTimestamp()
            });

            await read().fetchCars(car.workshopId);
            commit({ isLoading: false });
        } catch (error: any) {
            console.error('Error adding repair:', error);
            commit({ error: error.message, isLoading: false });
            throw error;
        }
    },

    // ⚠️ FIXED: Update Repair - usa ISO string per updatedAt
    updateRepair: async (carId: string, repairId: string, updates: Partial<Repair>) => {
        const { session, commit, read } = scopeStore(set, get);
        session.assertCurrent();
        commit({ isLoading: true, error: null });
        try {
            const carRef = doc(db, 'workshopCars', carId);
            const carDoc = await getDoc(carRef);
            session.assertCurrent();

            if (!carDoc.exists()) {
                throw new Error('Car not found');
            }

            const car = carDoc.data() as WorkshopCar;
            const now = new Date().toISOString();

            const updatedRepairs = car.repairs.map(repair =>
                repair.id === repairId
                    ? toStoredRepair({ ...repair, ...updates, updatedAt: now }) // ✅ ISO string
                    : repair
            );

            await updateDoc(carRef, {
                repairs: updatedRepairs,
                updatedAt: serverTimestamp()
            });

            await read().fetchCars(car.workshopId);
            commit({ isLoading: false });
        } catch (error: any) {
            console.error('Error updating repair:', error);
            commit({ error: error.message, isLoading: false });
            throw error;
        }
    },

    // Delete Repair
    deleteRepair: async (carId: string, repairId: string) => {
        const { session, commit, read } = scopeStore(set, get);
        session.assertCurrent();
        commit({ isLoading: true, error: null });
        try {
            const carRef = doc(db, 'workshopCars', carId);
            const carDoc = await getDoc(carRef);
            session.assertCurrent();

            if (!carDoc.exists()) {
                throw new Error('Car not found');
            }

            const car = carDoc.data() as WorkshopCar;
            const updatedRepairs = car.repairs.filter(repair => repair.id !== repairId);

            await updateDoc(carRef, {
                repairs: updatedRepairs,
                updatedAt: serverTimestamp()
            });

            await read().fetchCars(car.workshopId);
            commit({ isLoading: false });
        } catch (error: any) {
            console.error('Error deleting repair:', error);
            commit({ error: error.message, isLoading: false });
            throw error;
        }
    },

    // Add Part to Repair
    addPartToRepair: async (carId: string, repairId: string, part: Omit<RepairPart, 'id'>) => {
        const { session, commit, read } = scopeStore(set, get);
        session.assertCurrent();
        commit({ isLoading: true, error: null });
        try {
            const carRef = doc(db, 'workshopCars', carId);
            const carDoc = await getDoc(carRef);
            session.assertCurrent();

            if (!carDoc.exists()) {
                throw new Error('Car not found');
            }

            const car = carDoc.data() as WorkshopCar;
            const now = new Date().toISOString();

            const newPart = toStoredPart({
                ...part,
                id: `part_${Date.now()}`,
            });

            const updatedRepairs = car.repairs.map(repair => {
                if (repair.id === repairId) {
                    return {
                        ...repair,
                        parts: [...(repair.parts || []), newPart],
                        updatedAt: now, // ✅ ISO string
                    };
                }
                return repair;
            });

            await updateDoc(carRef, {
                repairs: updatedRepairs,
                updatedAt: serverTimestamp()
            });

            await read().fetchCars(car.workshopId);
            commit({ isLoading: false });
        } catch (error: any) {
            console.error('Error adding part:', error);
            commit({ error: error.message, isLoading: false });
            throw error;
        }
    },

    // Update Repair Part
    updateRepairPart: async (carId: string, repairId: string, partId: string, updates: Partial<RepairPart>) => {
        const { session, commit, read } = scopeStore(set, get);
        session.assertCurrent();
        commit({ isLoading: true, error: null });
        try {
            const carRef = doc(db, 'workshopCars', carId);
            const carDoc = await getDoc(carRef);
            session.assertCurrent();

            if (!carDoc.exists()) {
                throw new Error('Car not found');
            }

            const car = carDoc.data() as WorkshopCar;
            const now = new Date().toISOString();

            const updatedRepairs = car.repairs.map(repair => {
                if (repair.id === repairId) {
                    return {
                        ...repair,
                        parts: repair.parts.map(part =>
                            part.id === partId ? toStoredPart({ ...part, ...updates }) : part
                        ),
                        updatedAt: now, // ✅ ISO string
                    };
                }
                return repair;
            });

            await updateDoc(carRef, {
                repairs: updatedRepairs,
                updatedAt: serverTimestamp()
            });

            await read().fetchCars(car.workshopId);
            commit({ isLoading: false });
        } catch (error: any) {
            console.error('Error updating part:', error);
            commit({ error: error.message, isLoading: false });
            throw error;
        }
    },

    // Delete Repair Part
    deleteRepairPart: async (carId: string, repairId: string, partId: string) => {
        const { session, commit, read } = scopeStore(set, get);
        session.assertCurrent();
        commit({ isLoading: true, error: null });
        try {
            const carRef = doc(db, 'workshopCars', carId);
            const carDoc = await getDoc(carRef);
            session.assertCurrent();

            if (!carDoc.exists()) {
                throw new Error('Car not found');
            }

            const car = carDoc.data() as WorkshopCar;
            const now = new Date().toISOString();

            const updatedRepairs = car.repairs.map(repair => {
                if (repair.id === repairId) {
                    return {
                        ...repair,
                        parts: repair.parts.filter(part => part.id !== partId),
                        updatedAt: now, // ✅ ISO string
                    };
                }
                return repair;
            });

            await updateDoc(carRef, {
                repairs: updatedRepairs,
                updatedAt: serverTimestamp()
            });

            await read().fetchCars(car.workshopId);
            commit({ isLoading: false });
        } catch (error: any) {
            console.error('Error deleting part:', error);
            commit({ error: error.message, isLoading: false });
            throw error;
        }
    },

    // Selectors
    getCarById: (carId: string) => {
        return get().cars.find(car => car.id === carId);
    },

    getRepairDetails: (carId: string, repairId: string) => {
        const car = get().cars.find(c => c.id === carId);
        if (!car) return undefined;
        return car.repairs.find(repair => repair.id === repairId);
    },

    // Clear Error
    clearError: () => {
        set({ error: null });
    },

    // Reset
    reset: () => {
        set({
            cars: [],
            appointments: [],
            isLoading: false,
            error: null
        });
    }
}));