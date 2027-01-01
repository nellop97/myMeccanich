const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', '10.0.2.2']);
const LOCAL_SCHEMES = new Set(['content:', 'ph:', 'assets-library:']);

const DEMO_WEB_CONTENT_SECURITY_POLICY = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "form-action 'self'",
    "connect-src 'self' http://localhost:* http://127.0.0.1:* http://[::1]:* ws://localhost:* ws://127.0.0.1:* ws://[::1]:*",
    "img-src 'self' data: blob: http://localhost:* http://127.0.0.1:* http://[::1]:*",
    "media-src 'self' data: blob:",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
].join('; ');

/** Adds a browser-level egress restriction to the local demo web build. */
export function installDemoContentSecurityPolicy(): void {
    if (typeof document === 'undefined') return;

    const host = globalThis.location?.hostname.toLowerCase();
    if (!host || !['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)) {
        throw new Error('La modalità demo web è consentita solo su un server locale.');
    }

    const meta = document.createElement('meta');
    meta.httpEquiv = 'Content-Security-Policy';
    meta.content = DEMO_WEB_CONTENT_SECURITY_POLICY;
    document.head.prepend(meta);
}

/** Allows Firebase emulator traffic only, plus local app resources, in demo mode. */
export function isAllowedDemoNetworkUrl(input: unknown): boolean {
    const raw = typeof input === 'string'
        ? input
        : input && typeof input === 'object' && 'url' in input
            ? String((input as { url: unknown }).url)
            : String(input);

    const baseOrigin = typeof globalThis.location !== 'undefined' ? globalThis.location.origin : undefined;
    // Relative URLs are allowed only when the page itself is served from a
    // loopback origin. A remote hosting origin must never become the base.
    if (raw.startsWith('/')) {
        if (!baseOrigin || raw.startsWith('//')) return false;
        try {
            const origin = new URL(baseOrigin);
            const host = origin.hostname.toLowerCase();
            if (!LOOPBACK_HOSTS.has(host)) return false;
            const resolved = new URL(raw, origin);
            return (resolved.protocol === 'http:' || resolved.protocol === 'https:') && LOOPBACK_HOSTS.has(resolved.hostname.toLowerCase());
        } catch {
            return false;
        }
    }

    try {
        const url = new URL(raw);
        if (LOCAL_SCHEMES.has(url.protocol)) return true;
        if (url.protocol === 'file:') return url.hostname === '' || url.hostname.toLowerCase() === 'localhost';
        if (url.protocol === 'blob:') {
            const blobOrigin = url.origin;
            return blobOrigin === 'null' || isAllowedDemoNetworkUrl(blobOrigin);
        }
        if (url.protocol === 'data:') return raw.toLowerCase().startsWith('data:image/');
        return ['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol) && LOOPBACK_HOSTS.has(url.hostname.toLowerCase());
    } catch {
        return false;
    }
}

export function assertDemoNetworkUrl(input: unknown): void {
    if (!isAllowedDemoNetworkUrl(input)) {
        throw new Error('Richiesta di rete esterna bloccata nella modalità di collaudo locale.');
    }
}

let installed = false;

/** Blocks external JavaScript transports and image URLs in the local demo runtime. */
export function installDemoNetworkGuard(): void {
    if (installed || typeof globalThis === 'undefined') return;
    installed = true;

    const guardedGlobal = globalThis as typeof globalThis & {
        fetch?: typeof fetch;
        XMLHttpRequest?: typeof XMLHttpRequest;
    };

    if (guardedGlobal.fetch) {
        const originalFetch = guardedGlobal.fetch.bind(globalThis);
        guardedGlobal.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
            assertDemoNetworkUrl(input);
            return originalFetch(input, init);
        }) as typeof fetch;
    }

    const Xhr = guardedGlobal.XMLHttpRequest;
    if (Xhr?.prototype) {
        const originalOpen = Xhr.prototype.open;
        Xhr.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
            assertDemoNetworkUrl(url);
            return Reflect.apply(originalOpen, this, [method, String(url), ...rest]);
        } as typeof Xhr.prototype.open;
    }

    const ImageConstructor = (globalThis as typeof globalThis & { Image?: typeof Image }).Image;
    const imageSrc = ImageConstructor && Object.getOwnPropertyDescriptor(ImageConstructor.prototype, 'src');
    if (imageSrc?.get && imageSrc.set) {
        Object.defineProperty(ImageConstructor!.prototype, 'src', {
            configurable: imageSrc.configurable,
            enumerable: imageSrc.enumerable,
            get: imageSrc.get,
            set(this: HTMLImageElement, value: string) {
                assertDemoNetworkUrl(value);
                imageSrc.set!.call(this, value);
            },
        });
    }
    if (ImageConstructor?.prototype) {
        const originalSetAttribute = ImageConstructor.prototype.setAttribute;
        ImageConstructor.prototype.setAttribute = function (this: HTMLImageElement, name: string, value: string) {
            if (name.toLowerCase() === 'src') assertDemoNetworkUrl(value);
            return Reflect.apply(originalSetAttribute, this, [name, value]);
        };
    }

    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const sendBeacon = navigator.sendBeacon.bind(navigator);
        navigator.sendBeacon = (url: string | URL, data?: BodyInit | null) => {
            assertDemoNetworkUrl(url);
            return sendBeacon(url, data);
        };
    }

    const Socket = (globalThis as typeof globalThis & { WebSocket?: typeof WebSocket }).WebSocket;
    if (Socket) {
        class GuardedWebSocket extends Socket {
            constructor(url: string | URL, protocols?: string | string[]) {
                assertDemoNetworkUrl(url);
                super(url, protocols);
            }
        }
        (globalThis as typeof globalThis & { WebSocket?: typeof WebSocket }).WebSocket = GuardedWebSocket;
    }

    const Source = (globalThis as typeof globalThis & { EventSource?: typeof EventSource }).EventSource;
    if (Source) {
        class GuardedEventSource extends Source {
            constructor(url: string | URL, eventSourceInitDict?: EventSourceInit) {
                assertDemoNetworkUrl(url);
                super(url, eventSourceInitDict);
            }
        }
        (globalThis as typeof globalThis & { EventSource?: typeof EventSource }).EventSource = GuardedEventSource;
    }
}

