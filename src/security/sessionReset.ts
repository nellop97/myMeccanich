import { useStore } from '../store';
import { useCarsStore } from '../store/useCarsStore';
import { useInvoicingStore } from '../store/invoicingStore';
import { useWorkshopStore } from '../store/workshopStore';
import { VehicleService } from '../services/VehicleService';
import { userSessionEpoch } from './sessionGuard';

// L'epoch viene invalidata prima di scollegare listener e svuotare gli store,
// così anche callback già accodate non possono ripopolare la sessione nuova.
export const transitionUserSession = (uid: string | null, force = false): boolean => {
    if (!userSessionEpoch.transition(uid, force)) return false;
    useStore.getState().logout();
    useCarsStore.getState().resetStore();
    useInvoicingStore.getState().resetStore();
    useWorkshopStore.getState().reset();
    VehicleService.getInstance().clearCache();
    return true;
};
