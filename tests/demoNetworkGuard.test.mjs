import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import {
    installDemoContentSecurityPolicy,
    installDemoNetworkGuard,
    isAllowedDemoNetworkUrl,
} from '../src/security/demoNetworkGuard.ts';

test('Firebase emulator loopback endpoints are allowed in demo mode', () => {
    for (const url of [
        'http://127.0.0.1:9099',
        'http://localhost:8080',
        'http://10.0.2.2:9199',
        'http://[::1]:5001',
        'file:///tmp/picked-photo.jpg',
        'content://media/external/images/123',
        'ph://ABCD-1234',
        'assets-library://asset/asset.JPG?id=123',
        'blob:http://localhost:8081/abc',
        'data:image/png;base64,AA==',
    ]) {
        assert.equal(isAllowedDemoNetworkUrl(url), true, url);
    }
});

test('Expo demo config has a distinct native identity and no native Firebase service files', () => {
    const config = execFileSync(process.execPath, ['-e', `
      const { expo } = require('./app.config.js');
      console.log(JSON.stringify({
        demoMode: expo.extra.demoMode,
        bundleIdentifier: expo.ios.bundleIdentifier,
        package: expo.android.package,
        iosGoogleServices: expo.ios.googleServicesFile ?? null,
        androidGoogleServices: expo.android.googleServicesFile ?? null,
        easProject: expo.extra.eas?.projectId ?? null,
      }));
    `], {
        cwd: new URL('..', import.meta.url),
        env: { ...process.env, MYMECHANIC_TEST_MODE: '1' },
        encoding: 'utf8',
    });
    assert.deepEqual(JSON.parse(config), {
        demoMode: true,
        bundleIdentifier: 'com.mymechanic.test',
        package: 'com.mymechanic.test',
        iosGoogleServices: null,
        androidGoogleServices: null,
        easProject: null,
    });
});

test('demo network guard rejects remote and non-image data requests', () => {
    for (const url of [
        'https://firestore.googleapis.com/v1/projects/real-project',
        'https://exp.host/--/api/v2/push/send',
        '//example.invalid/resource',
        '/api/profile',
        'file://remote-host/share/photo.jpg',
        'blob:https://remote.example.test/opaque-id',
        'data:text/plain,not-an-image',
        'ftp://localhost/resource',
    ]) {
        assert.equal(isAllowedDemoNetworkUrl(url), false, url);
    }
});

test('demo web CSP is installed only on loopback and blocks external resource origins', () => {
    const originalLocation = Object.getOwnPropertyDescriptor(globalThis, 'location');
    const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
    const inserted = [];

    try {
        Object.defineProperty(globalThis, 'location', {
            configurable: true,
            value: { hostname: 'localhost' },
        });
        Object.defineProperty(globalThis, 'document', {
            configurable: true,
            value: {
                createElement: () => ({}),
                head: { prepend: (meta) => inserted.push(meta) },
            },
        });

        installDemoContentSecurityPolicy();
        assert.equal(inserted.length, 1);
        assert.equal(inserted[0].httpEquiv, 'Content-Security-Policy');
        assert.match(inserted[0].content, /connect-src[^;]*127\.0\.0\.1/);
        assert.match(inserted[0].content, /img-src[^;]*blob:/);
        assert.doesNotMatch(inserted[0].content, /https:\/\//);

        Object.defineProperty(globalThis, 'location', {
            configurable: true,
            value: { hostname: 'remote.example.test' },
        });
        assert.throws(() => installDemoContentSecurityPolicy(), /server locale/);
    } finally {
        if (originalLocation) Object.defineProperty(globalThis, 'location', originalLocation);
        else delete globalThis.location;
        if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
        else delete globalThis.document;
    }
});

test('Firebase consumers use the guarded singleton instead of an ambient SDK app', async () => {
    const { readFileSync } = await import('node:fs');
    const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

    assert.match(source('../src/services/SyncService.ts'), /import\s+\{\s*db\s*\}\s+from\s+['"]\.\/firebase['"]/);
    assert.doesNotMatch(source('../src/services/SyncService.ts'), /initializeApp\(|getFirestore\(\)/);
    assert.match(source('../src/security/SecurityService.ts'), /import\s+\{\s*db\s+as\s+firebaseDb\s*\}/);
    assert.doesNotMatch(source('../src/security/SecurityService.ts'), /getFirestore\(\)/);
    assert.match(source('../src/screens/user/DocumentsListScreen.tsx'), /auth, storage\s*\}\s+from\s+['"]\.\.\/\.\.\/services\/firebase['"]/);
    assert.doesNotMatch(source('../src/screens/user/DocumentsListScreen.tsx'), /getStorage\(\)/);
});

test('installed demo guard blocks remote fetch, XHR, and browser image URLs before transport', async () => {
    const originalFetch = globalThis.fetch;
    const originalXHR = globalThis.XMLHttpRequest;
    const originalImage = globalThis.Image;
    const originalLocation = Object.getOwnPropertyDescriptor(globalThis, 'location');
    const transports = [];

    class FakeXHR {
        open(method, url) { transports.push(`xhr:${method}:${url}`); }
    }
    class FakeImage {
        set src(value) { transports.push(`image:${value}`); }
        get src() { return ''; }
        setAttribute(name, value) { transports.push(`image-attr:${name}:${value}`); }
    }

    try {
        Object.defineProperty(globalThis, 'location', {
            configurable: true,
            value: { origin: 'http://localhost:8081' },
        });
        globalThis.XMLHttpRequest = FakeXHR;
        globalThis.Image = FakeImage;
        globalThis.fetch = async (input) => {
            transports.push(`fetch:${String(input)}`);
            return new Response('ok');
        };
        installDemoNetworkGuard();

        assert.throws(() => globalThis.fetch('https://firestore.googleapis.com/'), /bloccata/);
        assert.throws(() => new FakeXHR().open('GET', 'https://storage.googleapis.com/file'), /bloccata/);
        assert.throws(() => { new FakeImage().src = 'https://cdn.example.test/photo.jpg'; }, /bloccata/);
        assert.throws(() => new FakeImage().setAttribute('src', 'https://cdn.example.test/photo.jpg'), /bloccata/);
        assert.deepEqual(transports, []);

        await globalThis.fetch('http://127.0.0.1:8080');
        new FakeXHR().open('GET', 'http://localhost:9199/object');
        new FakeImage().src = '/_expo/static/image.png';
        new FakeImage().setAttribute('src', '/_expo/static/image-attribute.png');
        assert.equal(transports.length, 4);
    } finally {
        globalThis.fetch = originalFetch;
        if (originalXHR === undefined) delete globalThis.XMLHttpRequest;
        else globalThis.XMLHttpRequest = originalXHR;
        if (originalImage === undefined) delete globalThis.Image;
        else globalThis.Image = originalImage;
        if (originalLocation) Object.defineProperty(globalThis, 'location', originalLocation);
        else delete globalThis.location;
    }
});
