import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import registry from '../../porting-registry';
import type { renderDirectDestroy } from '../fixtures/direct-destroy.server';
import reference from '../fixtures/ant-design-direct-destroy-reference.json' with { type: 'json' };
import {
  describeDirectDestroy, directDestroyNamedCss, directDestroyProfiles, observeDirectDestroy,
  type DirectDestroyProfile
} from './direct-destroy-driver';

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

/** Loads the fixture against the freshly built package. */
async function mountDirectDestroy(page: Page, profile: DirectDestroyProfile) {
  await page.goto(`/select-components-hydration.html?profile=${profile}`);
  if (describeDirectDestroy(profile).named) {
    await page.addStyleTag({ content: directDestroyNamedCss });
  }
  await page.addScriptTag({ type: 'module', url: '/direct-destroy.client.ts' });
}

for (const profile of directDestroyProfiles) {
  test(`${profile} follows the pinned Trigger lifetime`, async ({ page }) => {
    await mountDirectDestroy(page, profile);

    expect(await observeDirectDestroy(page, profile)).toEqual(reference.cases[profile]);
  });
}

test('strictly hydrates and keeps the native shell when the direct option releases the draft', async ({ page }) => {
  const profile = 'tooltip-direct-true';
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-direct-destroy-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/direct-destroy.server.ts', import.meta.url));
    const render: typeof renderDirectDestroy = (await server.ssrLoadModule(path)).renderDirectDestroy;
    await page.goto(`/select-components-hydration.html?profile=${profile}&hydrate`);
    const root = page.locator('#root');
    await root.evaluate((node, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, render(profile));
    const trigger = page.locator('#direct-destroy-trigger');
    const original = await trigger.elementHandle();
    await expect(root.locator('#direct-destroy-editor')).toHaveCount(0);
    await trigger.focus();

    await page.addScriptTag({ type: 'module', url: '/direct-destroy.client.ts' });

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(trigger).toBeFocused();
    expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);
    await original.dispose();

    const popup = page.locator('.direct-destroy-panel');
    const shell = await popup.elementHandle();
    expect(await observeDirectDestroy(page, profile)).toEqual(reference.cases[profile]);
    expect(await popup.evaluate((node, before) => node === before, shell)).toBe(true);
    await shell.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { force: true, recursive: true });
  }
});
