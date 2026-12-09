import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import type { renderPopupMotion } from '../fixtures/popup-motion.server';
import reference from '../fixtures/ant-design-popup-motion-reference.json' with { type: 'json' };
import {
  observePopupMotion, popupMotionReferenceProfiles, readPopupMotion, togglePopupMotion,
  type PopupMotionProfile
} from './popup-motion-driver';

test.use({ viewport: reference.reference.viewport });

/** Loads the original fixture entry against the freshly built package. */
async function mountMotion(page: Page, profile: PopupMotionProfile) {
  await page.goto(`/select-components-hydration.html?profile=${profile}`);
  await page.addScriptTag({ type: 'module', url: '/popup-motion.client.ts' });
}

/** Lets a test advance the phase frames without letting the deadline run during Playwright calls. */
async function pauseMotionClock(page: Page) {
  const start = new Date('2026-01-01T00:00:00Z');
  const paused = new Date('2026-01-01T00:00:01Z');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(paused);
}

for (const profile of popupMotionReferenceProfiles) {
  test(`${profile} follows the pinned direct popup motion contract`, async ({ page }) => {
    await mountMotion(page, profile);

    expect(await observePopupMotion(page, profile)).toEqual(reference.cases[profile]);
  });
}

test('a vetoed deadline only settles on a transition event from the popup node', async ({ page }) => {
  await mountMotion(page, 'end-veto');
  const state = () => readPopupMotion(page, 'end-veto');
  await expect.poll(async () => (await state()).events.at(-1)).toMatchObject({
    part: 'panel', step: 'appear-end', deadline: true
  });
  const panel = page.locator('.motion-surface-probe');
  const descendant = panel.locator('.ant-popover-content');
  const before = await state();

  await descendant.dispatchEvent('transitionend', { bubbles: true });

  await expect.poll(state).toEqual(before);
  await panel.dispatchEvent('transitionend', { bubbles: true });
  await expect.poll(async () => (await state()).events.slice(-3)).toMatchObject([
    { part: 'panel', step: 'appear-end', deadline: false },
    { part: 'override', step: 'settled', open: true },
    { part: 'owner', step: 'settled', open: true }
  ]);
});

test('reopening invalidates an unfinished leave and its visibility callback', async ({ page }) => {
  await pauseMotionClock(page);
  await mountMotion(page, 'popover');
  await page.locator('.motion-surface-probe').waitFor({ state: 'attached' });
  await page.clock.runFor(300);
  const before = (await readPopupMotion(page, 'popover')).events.length;

  await togglePopupMotion(page);
  await page.clock.runFor(55);
  await expect(page.locator('.motion-surface-probe')).toHaveAttribute('inert', '');
  await togglePopupMotion(page);
  await page.clock.runFor(300);

  const events = (await readPopupMotion(page, 'popover')).events.slice(before);
  expect(events.map(event => event.step)).toContain('leave-prepare');
  expect(events.map(event => event.step)).not.toContain('leave-end');
  expect(events.filter(event => event.step === 'settled')).toEqual([
    { part: 'override', step: 'settled', open: true },
    { part: 'owner', step: 'settled', open: true }
  ]);
});

test('unmounting the popup clears a pending direct motion deadline', async ({ page }) => {
  await pauseMotionClock(page);
  await mountMotion(page, 'popover');
  await page.locator('.motion-surface-probe').waitFor({ state: 'attached' });
  await page.clock.runFor(80);
  expect((await readPopupMotion(page, 'popover')).events.at(-1)?.step).toBe('appear-active');
  await page.locator('#motion-remove').evaluate((button: HTMLButtonElement) => button.click());
  const before = await readPopupMotion(page, 'popover');

  await page.clock.runFor(300);

  expect(before.shown).toBe(false);
  expect(before.events.every(event => event.step !== 'settled')).toBe(true);
  expect(await readPopupMotion(page, 'popover')).toEqual(before);
});

test('reduced motion retains preparation and both visibility notifications', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mountMotion(page, 'popover');

  await expect.poll(async () => (await readPopupMotion(page, 'popover')).events).toEqual([
    { part: 'override', step: 'settled', open: true },
    { part: 'owner', step: 'settled', open: true }
  ]);
  await togglePopupMotion(page);
  await expect.poll(async () => (await readPopupMotion(page, 'popover')).events.slice(2)).toEqual([
    { part: 'panel', step: 'leave-prepare' },
    { part: 'override', step: 'settled', open: false },
    { part: 'owner', step: 'settled', open: false }
  ]);
});

test('the shared background can finish its leave independently of the foreground', async ({ page }) => {
  await mountMotion(page, 'shared-tail');
  await page.locator('#motion-trigger').hover();
  const state = () => readPopupMotion(page, 'shared-tail');
  await expect.poll(async () => (await state()).events.at(-1)).toEqual({
    part: 'override', step: 'settled', open: true
  });
  await page.mouse.move(0, 0);

  await expect.poll(async () => (await state()).events.at(-1)).toEqual({
    part: 'override', step: 'settled', open: false
  });
  const panel = page.locator('.motion-surface-probe');
  const background = panel.locator('[data-ant-tooltip-unique-background]');
  await expect(panel).toHaveAttribute('inert', '');
  await expect(background).toBeVisible();
  await expect(panel.locator('.motion-container').last()).toBeHidden();

  await background.dispatchEvent('transitionend', { bubbles: true });
  await expect(panel).toBeHidden();
  await expect.poll(async () => (await state()).background.at(-1)).toMatchObject({
    part: 'background', step: 'leave-end', deadline: false
  });
});

for (const profile of ['popover', 'force-render'] as const) {
  test(`strictly hydrates direct motion for ${profile}`, async ({ page }) => {
    const cacheDir = await mkdtemp(join(tmpdir(), 'antd-popup-motion-'));
    let server: ViteDevServer | undefined;
    try {
      server = await createServer({
        configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir
      });
      const path = fileURLToPath(new URL('../fixtures/popup-motion.server.ts', import.meta.url));
      const render: typeof renderPopupMotion = (await server.ssrLoadModule(path)).renderPopupMotion;
      await page.goto(`/select-components-hydration.html?profile=${profile}&hydrate`);
      const root = page.locator('#root');
      await root.evaluate((node, { head, body }) => {
        document.head.insertAdjacentHTML('beforeend', head);
        node.innerHTML = body;
      }, render(profile));
      const trigger = page.locator('#motion-trigger');
      const original = await trigger.elementHandle();
      await trigger.focus();
      await page.addScriptTag({ type: 'module', url: '/popup-motion.client.ts' });

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(trigger).toBeFocused();
      expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);
      await original.dispose();
      expect(await observePopupMotion(page, profile)).toEqual(reference.cases[profile]);
    }
    finally {
      await server?.close();
      await rm(cacheDir, { force: true, recursive: true });
    }
  });
}
