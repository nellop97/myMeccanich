// La targa è utilizzata anche come chiave dei veicoli d'officina:
// questo modulo modifica soltanto i dati descrittivi del veicolo.
export type VehicleEditFields = { make: string; model: string; year: string };
export type VehicleEditPatch = Partial<{ make: string; model: string; year: number }>;
export type VehicleEditErrors = Partial<Record<keyof VehicleEditFields, string>>;

export const resolveVehicleRoute = (params: unknown):
  { mode: 'add' } | { mode: 'edit'; vehicleId: string } | { mode: 'invalid' } => {
  // Soltanto la route senza parametri rappresenta una creazione.
  // Una richiesta di modifica malformata non deve mai aprire il wizard di add.
  if (params === undefined) return { mode: 'add' };
  if (typeof params === 'object' && params !== null && 'vehicleId' in params) {
    const id = params.vehicleId;
    if (typeof id === 'string' && id.trim() === id && id !== '' && !id.includes('/')) {
      return { mode: 'edit', vehicleId: id };
    }
  }
  return { mode: 'invalid' };
};

const textValue = (value: unknown) => typeof value === 'string' ? value : '';

export const vehicleEditFields = (data: Record<string, unknown>): VehicleEditFields => ({
  make: textValue(data.make),
  model: textValue(data.model),
  year: typeof data.year === 'number' && Number.isFinite(data.year)
    ? String(data.year)
    : textValue(data.year),
});

export const canEditOwnedVehicle = (data: Record<string, unknown>, uid: string): boolean =>
  !!uid && data.ownerId === uid && data.isActive !== false && data.transferPending !== true;

// Solo i campi realmente modificati finiscono nella patch. Un dato legacy
// anomalo lasciato invariato non viene sovrascritto con un default inventato.
export const planVehicleEdits = (
  original: VehicleEditFields,
  draft: VehicleEditFields,
  currentYear = new Date().getFullYear(),
): { patch: VehicleEditPatch; errors: VehicleEditErrors } => {
  const patch: VehicleEditPatch = {};
  const errors: VehicleEditErrors = {};
  for (const field of ['make', 'model'] as const) {
    const next = draft[field].trim();
    if (next === original[field].trim()) continue;
    if (!next) errors[field] = field === 'make' ? 'Inserisci la marca.' : 'Inserisci il modello.';
    else if (next.length > 100) errors[field] = 'Usa al massimo 100 caratteri.';
    else patch[field] = next;
  }
  const nextYear = draft.year.trim();
  if (nextYear !== original.year.trim()) {
    if (!/^\d{4}$/.test(nextYear) || Number(nextYear) < 1950 || Number(nextYear) > currentYear + 1) {
      errors.year = `Inserisci un anno tra 1950 e ${currentYear + 1}.`;
    } else patch.year = Number(nextYear);
  }
  return { patch, errors };
};

export const hasVehicleEditConflict = (
  original: VehicleEditFields,
  latest: Record<string, unknown>,
  patch: VehicleEditPatch,
): boolean => {
  const current = vehicleEditFields(latest);
  return (Object.keys(patch) as Array<keyof VehicleEditFields>).some(key => current[key] !== original[key]);
};
