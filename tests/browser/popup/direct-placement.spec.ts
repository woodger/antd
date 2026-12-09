import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import registry from '../../porting-registry';
import type { renderDirectPlacement } from '../fixtures/direct-placement.server';
import reference from '../fixtures/ant-design-direct-placement-reference.json' with { type: 'json' };
import {
  directPlacementProfiles, observeDirectHandoff, observeDirectPlacement, type DirectPlacementProfile
} from './direct-placement-driver';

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

/** Loads the built package before any popup is measured. */
async function mountDirectPlacement(page: Page, profile: DirectPlacementProfile) {
  await page.goto(`/select-components-hydration.html?profile=${profile}`);
  await page.addScriptTag({ type: 'module', url: '/direct-placement.client.ts' });
}

for (const profile of directPlacementProfiles) {
  if (profile === 'handoff') {
    test('matches the new alignment when the shared panel changes owners', async ({ page }) => {
      await mountDirectPlacement(page, profile);

      expect(await observeDirectHandoff(page)).toEqual(reference.cases.handoff);
    });
  }
  else {
    test(`${profile} resolves direct placement and alignment like the pinned Trigger`, async ({ page }) => {
      await mountDirectPlacement(page, profile);

      expect(await observeDirectPlacement(page, profile)).toEqual(reference.cases[profile]);
    });
  }
}

test('strictly hydrates the trigger before applying a direct placement', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-direct-placement-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/direct-placement.server.ts', import.meta.url));
    const render: typeof renderDirectPlacement = (await server.ssrLoadModule(path)).renderDirectPlacement;
    await page.goto('/select-components-hydration.html?profile=placement-only&hydrate');
    const root = page.locator('#root');
    await root.evaluate((node, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, render('placement-only'));
    const trigger = page.locator('#direct-placement-anchor');
    const original = await trigger.elementHandle();
    await trigger.focus();
    await page.addScriptTag({ type: 'module', url: '/direct-placement.client.ts' });

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(trigger).toBeFocused();
    expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);
    expect(await observeDirectPlacement(page, 'placement-only')).toEqual(reference.cases['placement-only']);
    await original.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { force: true, recursive: true });
  }
});
