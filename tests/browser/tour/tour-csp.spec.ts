import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-tour-csp-scroll-reference.json'
  with { type: 'json' };
import configReference from '../fixtures/ant-design-config-provider-csp-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

const [firstNonce, nextNonce] = configReference.nonces;
const lockSelector = 'style[data-ant-tour-lock]';
const tourSelector = '.nonce-tour-tour';
const portals = ['default', 'body', 'custom', 'inline'] as const;
test.use({ viewport: reference.reference.viewport });

/** Verifies policy approval through CSSOM as well as the computed effect on the body. */
function readLock(page: Page) {
  return page.evaluate(selector => ({
    overflowY: getComputedStyle(document.body).overflowY,
    locks: [...document.head.querySelectorAll<HTMLStyleElement>(selector)].map(style => ({
      nonce: style.nonce || null,
      applied: Boolean(style.sheet?.cssRules.length)
    }))
  }), lockSelector);
}

type LockState = Awaited<ReturnType<typeof readLock>>;

/** Adds the authorized nonce to the scroll lock state measured without CSP in React. */
function withNonce(frame: LockState, nonce: string | null): LockState {
  return { overflowY: frame.overflowY, locks: frame.locks.map(lock => ({ ...lock, nonce })) };
}

for (const portal of portals) {
  test(`Tour honors CSP while using the ${portal} container`, async ({ page }) => {
    await page.goto(`/config-provider-csp.html?profile=tour&container=${portal}`);
    const tour = page.locator(tourSelector);
    const locks = page.locator(lockSelector);
    const source = reference.normal[portal];
    await expect.poll(() => readLock(page)).toEqual(withNonce(source.before, firstNonce));

    await page.getByRole('button', { name: 'Open CSP Tour' }).click();
    await expect(tour).toBeVisible();
    await expect.poll(() => readLock(page)).toEqual(withNonce(source.open, firstNonce));
    const original = await tour.elementHandle();
    const originalLocks = await locks.elementHandles();
    const close = tour.getByRole('button').first();
    await close.focus();

    await page.getByRole('button', { name: 'Change nonce' }).dispatchEvent('click');

    await expect.poll(() => readLock(page)).toEqual(withNonce(source.rotated, nextNonce));
    expect(await locks.evaluateAll((nodes, previous) =>
      nodes.every(node => !previous.includes(node)), originalLocks)).toBe(true);
    expect(await tour.evaluate((node, previous) => node === previous, original)).toBe(true);
    await expect(close).toBeFocused();

    await page.keyboard.press('Escape');

    await expect(tour).toHaveCount(0);
    await expect.poll(() => readLock(page)).toEqual(withNonce(source.closed, nextNonce));
  });
}

test('Tour resets the lock nonce and releases the style on owner removal', async ({ page }) => {
  await page.goto('/config-provider-csp.html?profile=tour-reset');
  const tour = page.locator(tourSelector);
  const source = reference.normal.default;
  await page.getByRole('button', { name: 'Open CSP Tour' }).click();
  await expect(tour).toBeVisible();
  await expect.poll(() => readLock(page)).toEqual(withNonce(source.open, firstNonce));

  await page.getByRole('button', { name: 'Reset nonce' }).dispatchEvent('click');

  await expect.poll(() => readLock(page)).toEqual(withNonce(source.open, null));
  const attributes = await page.locator(lockSelector).evaluateAll(nodes =>
    nodes.map(node => node.hasAttribute('nonce')));
  expect(attributes).toEqual(source.open.locks.map(() => false));
  await page.getByRole('button', { name: 'Remove CSP Tour' }).dispatchEvent('click');

  await expect(tour).toHaveCount(0);
  await expect.poll(() => readLock(page)).toEqual(withNonce(source.closed, null));
});
