import { test, expect, noUnexpectedErrors } from './helpers.js';

const TABS = ['signin', 'stepup', 'ciba', 'passkey', 'scenarios', 'diagram', 'raw', 'talk'];

test('Mock | Live toggle and the mode are in the header on every tab; Real is disabled with a reason and the page stays Mock', async ({ page, consoleErrors }) => {
  for (const tab of TABS) {
    await page.goto(`/#/${tab}`);
    // The shared TopMenu: the mode is a select whose value is the current source.
    await expect(page.getByTestId('mode-select')).toBeVisible();
    await expect(page.getByTestId('mode-select')).toHaveValue('mock');
    await expect(page.getByTestId('mode')).toContainText('MOCK: offline, no tenant');
    await expect(page.getByTestId('banner')).toHaveCount(0);
  }
  // rule 19: Real is a disabled option with the server's reason, so it sends nothing.
  const realOpt = page.getByTestId('mode-real');
  expect(await realOpt.evaluate((o) => o.disabled)).toBe(true);
  await expect(realOpt).toHaveAttribute('title', /Real \(live\) is not available in this lab/);
  await expect(realOpt).toHaveAttribute('title', /pingone-LAB/);
  await expect(page.getByTestId('mode-note')).toHaveCount(0);
  expect(noUnexpectedErrors(consoleErrors)).toEqual([]);
});

test('P toggles presenter mode and Esc leaves it; modifier keys and typing are ignored', async ({ page }) => {
  await page.goto('/#/signin');
  await expect(page.getByRole('link', { name: /Sign in/ })).toBeVisible(); // the lab has loaded and the key handler is attached
  const present = () => page.evaluate(() => document.documentElement.dataset.present === '1');
  const settled = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); // two frames: React has applied the key
  await page.keyboard.press('p');
  await expect.poll(present).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(present).toBe(false);
  for (const combo of ['Control+p', 'Meta+p', 'Alt+p']) { await page.keyboard.press(combo); await settled(); expect(await present(), combo).toBe(false); }
  await page.keyboard.press('Shift+P');
  await expect.poll(present).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(present).toBe(false);
  await page.getByRole('button', { name: /Open the flow/ }).click();
  await expect(page.getByLabel('Username')).toBeEnabled();
  await page.getByLabel('Username').fill('pp');
  await page.getByLabel('Username').press('p');
  await settled();
  expect(await present()).toBe(false);
  await expect(page.getByLabel('Username')).toHaveValue('ppp');
});

test('action buttons keep focus when they are not ready: aria-disabled, not disabled; the main landmark is there', async ({ page }) => {
  await page.goto('/#/signin');
  await expect(page.getByRole('main')).toHaveCount(1);
  const resume = page.getByRole('button', { name: /Resume \(GET \/as\/resume\)/ });
  await expect(resume).toHaveAttribute('aria-disabled', 'true');
  await expect(resume).not.toHaveAttribute('disabled', /.*/);
  await resume.focus();
  await resume.click({ force: true });
  await expect(resume).toBeFocused();
  await expect(page.getByTestId('flow-status')).not.toContainText('COMPLETED');
});

test.describe('fresh session', () => {
  test.use({ freshSession: true });
  test('the page opens on a MOCK modal, Got it closes it, a reload in the same session does not bring it back, and there is no banner', async ({ page }) => {
    await page.goto('/#/signin');
    const modal = page.getByTestId('mode-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toHaveAttribute('data-mode', 'mock');
    await expect(modal).toContainText('not a copy of PingOne');
    await expect(page.getByTestId('banner')).toHaveCount(0);
    await page.getByTestId('mode-modal-ok').click();
    await expect(modal).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('link', { name: /Sign in/ })).toBeVisible();
    await expect(page.getByTestId('mode-modal')).toHaveCount(0);
  });
});
