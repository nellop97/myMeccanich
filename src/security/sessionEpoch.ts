// Isola le operazioni avviate in una sessione, anche dopo logout e login con lo stesso UID.
export class SessionChangedError extends Error {
    constructor() {
        super('La sessione utente è cambiata');
        this.name = 'SessionChangedError';
    }
}

export const createSessionEpoch = () => {
    let identity: string | null | undefined;
    let generation = 0;

    return {
        transition(next: string | null, force = false) {
            if (identity === next && !force) return false;
            identity = next;
            generation++;
            return true;
        },
        capture(readUid: () => string | null) {
            const uid = readUid();
            const startedAt = generation;
            const isCurrent = (expectedUid?: string) =>
                uid !== null && identity === uid && readUid() === uid && generation === startedAt &&
                (expectedUid === undefined || uid === expectedUid);
            return {
                uid,
                isCurrent,
                assertCurrent(expectedUid?: string) {
                    if (!isCurrent(expectedUid)) throw new SessionChangedError();
                },
                guard<Args extends unknown[], Result>(callback: (...args: Args) => Result) {
                    return (...args: Args) => isCurrent() ? callback(...args) : undefined;
                },
            };
        },
    };
};

// Migrazione e reidratazione selezionano una allowlist di impostazioni del
// dispositivo. Nessun campo user/sessione proveniente da storage entra nello store.
export const deviceSettingsOnly = <P extends object, A extends object>(
    persisted: unknown,
    defaults: { darkMode: boolean; preferences: P; appSettings: A }
) => {
    const saved = (persisted ?? {}) as Partial<typeof defaults>;
    return {
        darkMode: saved.darkMode ?? defaults.darkMode,
        preferences: { ...defaults.preferences, ...saved.preferences },
        appSettings: { ...defaults.appSettings, ...saved.appSettings },
    };
};
