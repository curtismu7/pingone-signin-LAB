import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect } from '@playwright/test';

export const SHOTS = process.env.E2E_SHOTS || path.resolve(import.meta.dirname, '../test-results/shots');
fs.mkdirSync(SHOTS, { recursive: true });

// Every test starts from a clean lab and collects console errors and uncaught page errors.
// Chrome logs every 4xx fetch as a console "error" (Failed to load resource). Tests that refuse on purpose list the statuses they expect.
// The Real-or-mock modal opens on every fresh session and would cover the page: every test's context starts with it already dismissed (an init script, so a goto to
// another origin, such as localhost, is covered too). It is a fixture, not a hook: a hook declared in this shared file attaches to the first spec file only.
// The modal's own test opts out with test.use({ freshSession: true }).
export const dismissModal = () => { try { sessionStorage.setItem('psl-mode-seen-mock', '1'); sessionStorage.setItem('psl-mode-seen-real', '1'); } catch { /* blocked */ } };
export const test = base.extend({
  freshSession: [false, { option: true }],
  context: async ({ context, freshSession }, use) => { if (!freshSession) await context.addInitScript(dismissModal); await use(context); },
  consoleErrors: async ({ page }, use) => {
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    await use(errors);
  },
});
test.beforeEach(async ({ request }) => { expect((await request.post('/api/reset', { data: {} })).ok()).toBeTruthy(); });

export const noUnexpectedErrors = (errors, { allowResourceFailures = false } = {}) => errors.filter((e) => !(allowResourceFailures && /Failed to load resource/.test(e)));
export const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
export { expect };

export async function openFlow(page) {
  await page.goto('/#/signin');
  await page.getByRole('button', { name: /Open the flow/ }).click();
  await expect(page.getByTestId('flow-status')).toContainText('USERNAME_PASSWORD_REQUIRED');
}
export async function password(page, user, pw = 'mock-password') {
  await page.getByLabel('Username').fill(user);
  await page.getByLabel('Password', { exact: true }).fill(pw);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}
