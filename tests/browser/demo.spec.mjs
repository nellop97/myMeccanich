import { test, expect } from '@playwright/test';

for (const width of [375, 1280]) {
  test(`demo web ${width}px: banner, form e isolamento`, async ({ page }) => {
    const externalRequests = [];
    await page.setViewportSize({ width, height: 800 });
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (['localhost', '127.0.0.1', '::1'].includes(url.hostname)) return route.continue();
      externalRequests.push(url.href);
      return route.abort();
    });

    await page.goto('/');
    await expect(page.getByText('TEST LOCALE · solo dati sintetici')).toBeVisible();
    await expect(page.getByText('Bentornato!')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Accedi', exact: true })).toBeVisible();

    await page.locator('input[type="email"]').fill('persona@example.com');
    await page.locator('input[type="password"]').fill('password-sintetica');
    await page.getByRole('button', { name: 'Accedi', exact: true }).click();
    await expect(page.getByText('Nel test locale usa un account sintetico @example.invalid')).toBeVisible();
    expect(externalRequests).toEqual([]);

    await page.locator('input[type="email"]').fill('persona@example.invalid');
    await page.route('http://127.0.0.1:9099/**', route => route.abort('internetdisconnected'));
    await page.getByRole('button', { name: 'Accedi', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Errore di connessione. Verifica la tua rete.' })).toBeVisible();
    await expect(page.getByText('Bentornato!')).toBeVisible();
    expect(externalRequests).toEqual([]);
  });
}
