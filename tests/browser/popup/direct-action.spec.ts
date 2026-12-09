import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import registry from '../../porting-registry';
import type { renderDirectAction } from '../fixtures/direct-action.server';
import reference from '../fixtures/ant-design-direct-action-reference.json' with { type: 'json' };
import { directActionProfiles, observeDirectAction, type DirectActionProfile } from './direct-action-driver';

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

/** Mounts the profile through the built package. */
async function mountDirectAction(page: Page, profile: DirectActionProfile) {
  await page.goto(`/select-components-hydration.html?profile=${profile}`);
  await page.addScriptTag({ type: 'module', url: '/direct-action.client.ts' });
}

for (const profile of directActionProfiles.filter(profile => profile !== 'tooltip-shared')) {
  test(`${profile} follows the pinned Trigger actions`, async ({ page }) => {
    await mountDirectAction(page, profile);

    expect(await observeDirectAction(page, profile)).toEqual(reference.cases[profile]);
  });
}

test('the shared Tooltip honors the direct action and closes on an outside press', async ({ page }) => {
  const profile = 'tooltip-shared';
  await mountDirectAction(page, profile);

  const frames = await observeDirectAction(page, profile);
  const expected = reference.cases[profile];
  const outsideIndex = expected.findIndex(frame => frame.step === 'outside click');

  expect(outsideIndex).toBeGreaterThan(0);
  expect(frames.slice(0, outsideIndex)).toEqual(expected.slice(0, outsideIndex));
  // The native shared panel uses the configured close actions for outside presses.
  expect(frames.slice(outsideIndex)).toEqual([
    { step: 'outside click', visible: false, requests: [false] },
    { step: 'context menu', visible: false, requests: [] },
    { step: 'outside after context menu', visible: false, requests: [] }
  ]);
});

test('strictly hydrates the focused trigger with an explicit action reset', async ({ page }) => {
  const profile = 'tooltip-undefined';
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-direct-action-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/direct-action.server.ts', import.meta.url));
    const render: typeof renderDirectAction = (await server.ssrLoadModule(path)).renderDirectAction;
    await page.goto(`/select-components-hydration.html?profile=${profile}&hydrate`);
    const root = page.locator('#root');
    await root.evaluate((node, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, render(profile));
    const trigger = root.locator('#direct-action-trigger');
    const original = await trigger.elementHandle();
    await trigger.focus();

    await page.addScriptTag({ type: 'module', url: '/direct-action.client.ts' });

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(trigger).toBeFocused();
    expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);
    await original.dispose();
    expect(await observeDirectAction(page, profile)).toEqual(reference.cases[profile]);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { force: true, recursive: true });
  }
});
