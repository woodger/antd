import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import registry from '../../porting-registry';
import type { renderUniqueBackground } from '../fixtures/unique-background.server';
import reference from '../fixtures/ant-design-unique-background-reference.json' with { type: 'json' };
import {
  backgroundOwners, getBackgroundTrigger, observeBackgroundPriority, observeBackgroundTransfer,
  observeUniqueBackground, type UniqueBackgroundProfile
} from './unique-background-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone
});

test.beforeEach(() => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
  });
});

/** Starts the fixture with the built library package. */
async function mountBackground(page: Page, profile: UniqueBackgroundProfile) {
  await page.goto(`/select-components-hydration.html?profile=${profile}`);
  await page.addScriptTag({ type: 'module', url: '/unique-background.client.ts' });
}

for (const profile of backgroundOwners) {
  test(`${profile} reacquires class and style overrides only for the shared background`, async ({ page }) => {
    await mountBackground(page, profile);

    expect(await observeUniqueBackground(page, profile)).toEqual(reference.cases[profile]);
  });
}

test('a standalone Tooltip leaves its root and body independent of the group background options', async ({ page }) => {
  await mountBackground(page, 'standalone');

  expect(await observeUniqueBackground(page, 'standalone')).toEqual(reference.cases.standalone);
});

test('explicit field clears and zeros take precedence over the measured and motion styles', async ({ page }) => {
  await mountBackground(page, 'priority');

  expect(await observeBackgroundPriority(page)).toEqual(reference.cases.priority);
});

test('moves the same background between the authored dimensions of two owners', async ({ page }) => {
  await mountBackground(page, 'transfer');
  await getBackgroundTrigger(page, 'transfer').hover();
  const background = page.locator('[data-ant-tooltip-unique-background]');
  const original = await background.elementHandle();

  expect(await observeBackgroundTransfer(page)).toEqual(reference.cases.transfer);
  expect(await background.evaluate((node, before) => node === before, original)).toBe(true);

  await expect.poll(() => background.evaluate(node => {
    const style = getComputedStyle(node);
    return [style.width, style.height];
  })).toEqual(['141px', '44px']);
  await original.dispose();
});

test('strictly hydrates the trigger before acquiring and styling the background', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-unique-background-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/unique-background.server.ts', import.meta.url));
    const render: typeof renderUniqueBackground = (await server.ssrLoadModule(path)).renderUniqueBackground;
    await page.goto('/select-components-hydration.html?profile=priority&hydrate');
    const root = page.locator('#root');
    await root.evaluate((node, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, render('priority'));
    const trigger = getBackgroundTrigger(page, 'priority');
    const original = await trigger.elementHandle();
    await trigger.focus();

    await page.addScriptTag({ type: 'module', url: '/unique-background.client.ts' });

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(trigger).toBeFocused();
    expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);
    expect(await observeBackgroundPriority(page)).toEqual(reference.cases.priority);
    await original.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { force: true, recursive: true });
  }
});
