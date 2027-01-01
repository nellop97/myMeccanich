import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
    assertDemoAssetUriAllowed,
    assertDemoEmailAllowed,
    isSyntheticDemoEmail,
    runWithDemoAssetGuard,
    runWithDemoEmailGuard,
} from '../src/security/firebaseDemoGuards.ts';

const readSource = (relativePath) => readFileSync(new URL(relativePath, import.meta.url), 'utf8');
const methodBody = (source, start, end) => {
    const startIndex = source.indexOf(start);
    const endIndex = source.indexOf(end, startIndex + start.length);
    assert.notEqual(startIndex, -1, `Missing source marker: ${start}`);
    assert.notEqual(endIndex, -1, `Missing source marker: ${end}`);
    return source.slice(startIndex, endIndex);
};

test('demo email guard accepts only synthetic example.invalid addresses', () => {
    assert.doesNotThrow(() => assertDemoEmailAllowed('test-owner@example.invalid', true));
    assert.doesNotThrow(() => assertDemoEmailAllowed('SHOP@EXAMPLE.INVALID', true));

    for (const email of [
        'person@gmail.com',
        'owner@example.invalid.evil',
        'example.invalid@attacker.test',
        'no-domain',
    ]) {
        assert.throws(() => assertDemoEmailAllowed(email, true), /modalità demo/);
    }
    assert.equal(isSyntheticDemoEmail('owner@example.invalid'), true);
    assert.equal(isSyntheticDemoEmail(' owner@example.invalid '), false);
    assert.equal(isSyntheticDemoEmail('person@example.invalid.evil'), false);
});

test('demo email guard leaves non-demo behavior unchanged', () => {
    assert.doesNotThrow(() => assertDemoEmailAllowed('person@gmail.com', false));
});

test('blocked demo email prevents the complete auth and profile update sequence', () => {
    const calls = [];
    assert.throws(
        () => runWithDemoEmailGuard('person@gmail.com', async () => {
            calls.push('credential', 'reauthenticate', 'updateEmail', 'updateProfile');
        }, true),
        /modalità demo/
    );
    assert.deepEqual(calls, []);
});

test('demo asset guard accepts local picker schemes', () => {
    for (const uri of [
        'file:///tmp/picked-photo.jpg',
        'content://media/external/images/123',
        'ph://ABCD-1234',
        'assets-library://asset/asset.JPG?id=123',
        'blob:https://localhost/9c1c',
        'data:image/jpeg;base64,AA==',
    ]) {
        assert.doesNotThrow(() => assertDemoAssetUriAllowed(uri, true));
    }
});

test('demo asset guard rejects remote and unsupported URI schemes', () => {
    for (const uri of [
        'https://storage.example.test/photo.jpg',
        'http://127.0.0.1/photo.jpg',
        '//example.test/photo.jpg',
        'file://remote-host/share/photo.jpg',
        'ftp://example.test/photo.jpg',
        'javascript:alert(1)',
        '/relative/photo.jpg',
    ]) {
        assert.throws(() => assertDemoAssetUriAllowed(uri, true), /modalità demo/);
    }
});

test('demo asset guard does not change ordinary production URI behavior', () => {
    assert.doesNotThrow(() => assertDemoAssetUriAllowed('https://cdn.example.test/photo.jpg', false));
});

test('blocked demo asset prevents image probing, manipulation, and fetch', () => {
    const calls = [];
    assert.throws(
        () => runWithDemoAssetGuard('https://remote.example.test/photo.jpg', async () => {
            calls.push('Image.src', 'ImageManipulator', 'fetch');
        }, true),
        /modalità demo/
    );
    assert.deepEqual(calls, []);
});

test('service guards precede auth, image probing, and file fetch operations', () => {
    const profile = readSource('../src/services/ProfileService.ts');
    const profileEmail = methodBody(profile, 'async changeEmail(', 'async changePassword(');
    assert.ok(profileEmail.indexOf('runWithDemoEmailGuard') < profileEmail.indexOf('EmailAuthProvider.credential'));
    assert.ok(profileEmail.indexOf('const emailToUse = demoMode ? newEmail.trim() : newEmail;') < profileEmail.indexOf('runWithDemoEmailGuard'));
    assert.ok(profileEmail.indexOf('runWithDemoEmailGuard') < profileEmail.indexOf('reauthenticateWithCredential'));
    assert.ok(profileEmail.indexOf('runWithDemoEmailGuard') < profileEmail.indexOf('updateEmail('));
    const profilePhoto = methodBody(profile, 'async uploadProfilePhoto(', 'async removeProfilePhoto(');
    assert.ok(profilePhoto.indexOf('runWithDemoAssetGuard') < profilePhoto.indexOf('fetch(uri)'));

    const image = readSource('../src/services/ImageService.ts');
    const imageCompression = methodBody(image, 'async compressImage(', 'private async getImageInfo(');
    assert.ok(imageCompression.indexOf('runWithDemoAssetGuard') < imageCompression.indexOf('this.getImageInfo(uri)'));
    assert.ok(imageCompression.indexOf('runWithDemoAssetGuard') < imageCompression.indexOf('ImageManipulator.manipulateAsync'));
    const imageBase64 = methodBody(image, 'async imageToBase64(', 'isValidImageType(');
    assert.ok(imageBase64.indexOf('runWithDemoAssetGuard') < imageBase64.indexOf('fetch(uri)'));

    const upload = readSource('../src/services/UploadService.ts');
    const uploadCompression = methodBody(upload, 'async compressImage(', 'async uploadImage(');
    assert.ok(uploadCompression.indexOf('runWithDemoAssetGuard') < uploadCompression.indexOf('ImageManipulator.manipulateAsync'));
    const uriToBlob = methodBody(upload, 'private async uriToBlob(', 'generateFileName(');
    assert.ok(uriToBlob.indexOf('assertDemoAssetUriAllowed') < uriToBlob.indexOf('fetch(uri)'));
});
