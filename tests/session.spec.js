import { test, expect } from '@playwright/test';
import { injectWallet } from './wallet-double.js';
const ID = 'a6a7a83f-7346-4bac-8d59-93cb53275cee';
const URL = '/?attempt=' + ID;
const status = page => page.locator('#status');
const returnAnchor = page => page.locator('#return');
test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => {
    const target = new globalThis.URL(route.request().url());
    return target.hostname === 'localhost' ? route.continue() : route.abort();
  });
});
test('actual SDK status, approval, streamed chat, disconnect; return URL is unchanged', async ({ page }) => {
  await injectWallet(page);
  await page.goto(URL);
  await expect(status(page)).toHaveText('Not connected');
  await expect(page.getByRole('button', { name: 'Send test prompt' })).toBeDisabled();
  const expectedReturn = 'sessionlab://return?attempt=' + ID;
  await expect(returnAnchor(page)).toHaveAttribute('href', expectedReturn);
  await page.getByRole('button', { name: 'Connect wallet' }).click();
  await expect(status(page)).toHaveText('Connected in this browser');
  await expect(returnAnchor(page)).toHaveAttribute('href', expectedReturn);
  await page.getByRole('button', { name: 'Send test prompt' }).click();
  await expect(page.locator('#response')).toHaveText('Fixture answer');
  await page.getByRole('button', { name: 'Disconnect', exact: true }).click();
  await expect(status(page)).toHaveText('Not connected');
  await expect(page.getByRole('button', { name: 'Send test prompt' })).toBeDisabled();
  expect(await page.evaluate(() => window.fixture.calls)).toEqual(['status', 'connect', 'chat', 'disconnect']);
});
test('reload rechecks SDK; browser fixture restores approval without asserting native state', async ({ page }) => {
  await injectWallet(page);
  await page.goto(URL);
  await expect(status(page)).toHaveText('Not connected');
  await page.getByRole('button', { name: 'Connect wallet' }).click();
  await expect(status(page)).toHaveText('Connected in this browser');
  await page.getByRole('button', { name: 'Recheck by reloading' }).click();
  await expect(status(page)).toHaveText('Connected in this browser');
  expect(await page.evaluate(() => window.fixture.calls)).toEqual(['status']);
  await expect(returnAnchor(page)).toHaveAttribute('href', 'sessionlab://return?attempt=' + ID);
});
test('declined approval never enables chat, still permits leaving', async ({ page }) => {
  await injectWallet(page, { approval: 'decline' });
  await page.goto(URL);
  await expect(status(page)).toHaveText('Not connected');
  await page.getByRole('button', {name:'Connect wallet'}).click();
  await expect(status(page)).toHaveText('Connection not established');
  await expect(page.getByRole('button', {name:'Send test prompt'})).toBeDisabled();
  await expect(returnAnchor(page)).toBeVisible();
});
test('revocation during a chat suppresses late text and final response', async ({ page }) => {
  await injectWallet(page, { initiallyConnected: true, holdChat: true });
  await page.goto(URL);
  await expect(status(page)).toHaveText('Connected in this browser');
  await page.getByRole('button', {name:'Send test prompt'}).click();
  await expect(page.locator('#response')).toHaveText('Fixture partial');
  await page.evaluate(() => window.fixture.revoke());
  await expect(status(page)).toHaveText('Not connected');
  await page.evaluate(() => window.fixture.release());
  await expect.poll(() => page.evaluate(() => window.fixture.calls)).toContain('chat-observed-abort');
  await expect(page.locator('#response')).toHaveText('Connection changed. Request canceled; no answer is trusted.');
});
test('explicit cancellation suppresses late results and does not resend', async ({ page }) => {
  await injectWallet(page, { initiallyConnected: true, holdChat: true });
  await page.goto(URL);
  await expect(status(page)).toHaveText('Connected in this browser');
  await page.getByRole('button', {name:'Send test prompt'}).click();
  await expect(page.locator('#response')).toHaveText('Fixture partial');
  await page.getByRole('button', {name:'Cancel request'}).click();
  await page.evaluate(() => window.fixture.release());
  await expect.poll(() => page.evaluate(() => window.fixture.calls)).toContain('chat-observed-abort');
  await expect(page.locator('#response')).toHaveText('Request canceled. No automatic retry.');
  expect(await page.evaluate(() => window.fixture.calls.filter(c => c === 'chat').length)).toBe(1);
});
test('no wallet: connection absent, no chat, valid return available', async ({ page }) => {
  await page.goto(URL);
  await expect(status(page)).toHaveText('No wallet connection');
  await expect(page.getByRole('button', {name:'Send test prompt'})).toBeDisabled();
  await expect(returnAnchor(page)).toBeVisible();
});
test('forged query cannot create return link or wallet state', async ({ page }) => {
  await injectWallet(page);
  await page.goto('/?attempt=evil&connected=true&redirect=https://attacker.invalid');
  await expect(status(page)).toHaveText('Not connected');
  await expect(returnAnchor(page)).toBeHidden();
  await expect(page.getByRole('button', {name:'Send test prompt'})).toBeDisabled();
});
test('provider link event changes browser state without any native navigation', async ({ page }) => {
  await injectWallet(page);
  await page.goto(URL);
  await expect(status(page)).toHaveText('Not connected');
  await page.evaluate(() => window.fixture.approve());
  await expect(status(page)).toHaveText('Connected in this browser');
  await page.evaluate(() => window.fixture.revoke());
  await expect(status(page)).toHaveText('Not connected');
  expect(page.url()).toContain(URL);
});
