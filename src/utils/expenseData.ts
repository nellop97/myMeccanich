// Normalizzazione delle spese: nessuna scrittura o migrazione dei record legacy.
export const EXPENSE_CATEGORY_IDS = [
  'fuel', 'maintenance', 'insurance', 'parking', 'toll',
  'washing', 'fines', 'accessories', 'registration', 'other',
] as const;

export type ExpenseCategoryId = typeof EXPENSE_CATEGORY_IDS[number];
export type ExpensePeriod = 'month' | 'year' | 'all';

export interface NormalizedExpense {
  id: string;
  userId: string;
  vehicleId: string;
  category: ExpenseCategoryId;
  description: string;
  amountCents: number;
  date: Date;
}

const nonEmptyString = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null;

const categoryIds = new Set<string>(EXPENSE_CATEGORY_IDS);

export const normalizeExpenseCategory = (value: unknown): ExpenseCategoryId => {
  const category = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (category === 'tolls') return 'toll';
  if (category === 'tax') return 'registration';
  return categoryIds.has(category) ? category as ExpenseCategoryId : 'other';
};

// Accetta soltanto un importo positivo con al massimo due decimali, virgola o punto.
// Il calcolo usa interi, senza parseFloat('12,50') (= 12) né prefissi numerici parziali.
export const parseExpenseAmountCents = (input: string): number | null => {
  const match = input.trim().match(/^(\d+)(?:[.,](\d{1,2}))?$/);
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
};

const normalizeAmountCents = (value: unknown): number | null => {
  if (typeof value === 'string') return parseExpenseAmountCents(value);
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  const cents = Math.round((value + Number.EPSILON) * 100);
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
};

// Compatibile con ISO legacy, date locali YYYY-MM-DD e Firestore Timestamp.
export const normalizeExpenseDate = (value: unknown): Date | null => {
  let date: Date;
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const localDay = new Date(0);
    localDay.setFullYear(year, month, day);
    localDay.setHours(12, 0, 0, 0);
    if (localDay.getFullYear() !== year || localDay.getMonth() !== month || localDay.getDate() !== day) return null;
    date = value.length === 10 ? localDay : new Date(value);
  } else if (value instanceof Date) {
    date = new Date(value.getTime());
  } else if (typeof value === 'object' && value !== null && 'toDate' in value && typeof value.toDate === 'function') {
    try {
      const converted: unknown = value.toDate();
      if (!(converted instanceof Date)) return null;
      date = new Date(converted.getTime());
    } catch {
      return null;
    }
  } else return null;
  return Number.isFinite(date.getTime()) ? date : null;
};

// ownerId è il campo canonico del veicolo; userId rimane un fallback legacy.
export const isOwnedActiveVehicle = (data: Record<string, unknown>, uid: string): boolean =>
  !!uid && (nonEmptyString(data.ownerId) ?? nonEmptyString(data.userId)) === uid && data.isActive !== false;

export const normalizeExpenseRecords = (records: Record<string, unknown>[], uid: string) => {
  const expenses: NormalizedExpense[] = [];
  const seen = new Set<string>();
  let excludedCount = 0;
  for (const record of records) {
    const id = nonEmptyString(record.id);
    // Difesa aggiuntiva oltre alla query Firestore userId-scoped.
    if (!id || !uid || record.userId !== uid) {
      excludedCount++;
      continue;
    }
    if (seen.has(id)) continue;

    const canonicalId = nonEmptyString(record.vehicleId);
    const legacyId = nonEmptyString(record.carId);
    const vehicleId = canonicalId ?? legacyId;
    const amountCents = normalizeAmountCents(record.amount);
    const date = normalizeExpenseDate(record.date);
    if (!vehicleId || (canonicalId && legacyId && canonicalId !== legacyId) || amountCents === null || !date) {
      excludedCount++;
      continue;
    }

    seen.add(id);
    expenses.push({
      id, userId: uid, vehicleId,
      category: normalizeExpenseCategory(record.category),
      description: nonEmptyString(record.description)?.trim() ?? 'Spesa senza descrizione',
      amountCents, date,
    });
  }
  return { expenses, excludedCount };
};

// Vista compatibile con i lettori legacy: importi in euro e data normalizzata,
// mantenendo i metadati opzionali del documento. Le query sono per UID; il
// filtro veicolo e l'ordinamento avvengono dopo la normalizzazione carId/vehicleId.
export const selectVehicleExpenseRecords = (
  records: Record<string, unknown>[],
  uid: string,
  vehicleIds: readonly string[],
) => {
  const selectedIds = new Set(vehicleIds);
  const { expenses } = normalizeExpenseRecords(records, uid);
  // Firestore restituisce ciascun documento una sola volta. Non utilizzare
  // metadati di record appartenenti a un altro utente.
  const sourceById = new Map<string, Record<string, unknown>>();
  for (const record of records) {
    if (record.userId === uid && typeof record.id === 'string' && !sourceById.has(record.id)) {
      sourceById.set(record.id, record);
    }
  }

  return expenses
    .filter(expense => selectedIds.has(expense.vehicleId))
    .sort((a, b) => b.date.getTime() - a.date.getTime() || a.id.localeCompare(b.id))
    .map(expense => {
      const source = sourceById.get(expense.id);
      return {
        id: expense.id,
        ownerId: expense.userId,
        vehicleId: expense.vehicleId,
        category: expense.category,
        description: expense.description,
        amount: expense.amountCents / 100,
        date: expense.date,
        notes: typeof source?.notes === 'string' ? source.notes : undefined,
        mileage: typeof source?.mileage === 'number' && Number.isFinite(source.mileage)
          ? source.mileage
          : undefined,
        receipt: typeof source?.receipt === 'string' ? source.receipt : undefined,
        createdAt: source?.createdAt,
      };
    });
};

export const calculateExpenseStats = (
  expenses: NormalizedExpense[],
  selectedVehicleId: string | null,
  period: ExpensePeriod,
  now = new Date(),
) => {
  const allForVehicle = selectedVehicleId === null
    ? expenses
    : expenses.filter(expense => expense.vehicleId === selectedVehicleId);

  let current = allForVehicle;
  let previous: NormalizedExpense[] = [];
  if (period !== 'all') {
    const y = now.getFullYear();
    const m = now.getMonth();
    const start = period === 'month' ? new Date(y, m, 1) : new Date(y, 0, 1);
    const end = period === 'month' ? new Date(y, m + 1, 1) : new Date(y + 1, 0, 1);
    const previousStart = period === 'month' ? new Date(y, m - 1, 1) : new Date(y - 1, 0, 1);
    current = allForVehicle.filter(expense => expense.date >= start && expense.date < end);
    previous = allForVehicle.filter(expense => expense.date >= previousStart && expense.date < start);
  }

  const categoryTotals = Object.fromEntries(EXPENSE_CATEGORY_IDS.map(id => [id, 0])) as Record<ExpenseCategoryId, number>;
  for (const expense of current) categoryTotals[expense.category] += expense.amountCents;
  const totalCents = current.reduce((sum, expense) => sum + expense.amountCents, 0);
  const previousTotalCents = previous.reduce((sum, expense) => sum + expense.amountCents, 0);
  const vehiclesWithExpenses = new Set(current.map(expense => expense.vehicleId)).size;
  return {
    expenses: [...current].sort((a, b) => b.date.getTime() - a.date.getTime() || a.id.localeCompare(b.id)),
    categoryTotals,
    totalCents,
    previousTotalCents,
    variation: previousTotalCents > 0 ? (totalCents - previousTotalCents) / previousTotalCents * 100 : null,
    averagePerVehicleCents: vehiclesWithExpenses > 0 ? Math.round(totalCents / vehiclesWithExpenses) : 0,
  };
};
