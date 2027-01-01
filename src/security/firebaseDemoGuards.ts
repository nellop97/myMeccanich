/**
 * Pure input guards for the isolated Firebase demo build. Callers pass the
 * centralized demo-mode value explicitly so the policy remains unit-testable.
 */

const SYNTHETIC_EMAIL_PATTERN = /^[^\s@]+@example\.invalid$/i;
const LOCAL_ASSET_URI_PATTERN = /^(?:file|content|ph|assets-library|blob|data):/i;

export function isSyntheticDemoEmail(email: string): boolean {
    return email === email.trim() && SYNTHETIC_EMAIL_PATTERN.test(email);
}

export function assertDemoEmailAllowed(email: string, demoMode: boolean): void {
    if (!demoMode) return;

    if (!isSyntheticDemoEmail(email)) {
        throw new Error('In modalità demo sono consentiti solo account @example.invalid.');
    }
}

export function runWithDemoEmailGuard<T>(
    email: string,
    operation: () => T,
    demoMode: boolean
): T {
    assertDemoEmailAllowed(email, demoMode);
    return operation();
}

/**
 * Demo builds may read picker/file data, but must never fetch an asset from a
 * remote host. The allow-list also rejects protocol-relative and unknown URLs.
 */
export function assertDemoAssetUriAllowed(uri: string, demoMode: boolean): void {
    if (!demoMode) return;

    if (uri !== uri.trim() || !LOCAL_ASSET_URI_PATTERN.test(uri)) {
        throw new Error('In modalità demo sono consentiti solo file locali selezionati dall’utente.');
    }

    // A file://host/path URI may refer to a network share. Expo picker files
    // are absolute local file URLs (file:///... or file://localhost/...).
    if (/^file:/i.test(uri) && !/^file:\/\/(?:localhost)?\//i.test(uri)) {
        throw new Error('In modalità demo sono consentiti solo file locali selezionati dall’utente.');
    }
}

export function runWithDemoAssetGuard<T>(
    uri: string,
    operation: () => T,
    demoMode: boolean
): T {
    assertDemoAssetUriAllowed(uri, demoMode);
    return operation();
}
