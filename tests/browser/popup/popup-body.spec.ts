import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-popup-body-reference.json' with { type: 'json' };
import type { renderPopupBody } from '../fixtures/popup-body.server';
import registry from '../../porting-registry';
import {
  observePopupBodyCache, observePopupBodyGate, observePopupBodyOwner, observeSharedPopupBody,
  popupBodyCaches, popupBodyGates, popupBodyOwners
} from './popup-body-driver';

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

for (const profile of popupBodyOwners) {
  test(`${profile} applies a direct body and restores the normal container`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/popup-body.client.ts' });

    const observed = await observePopupBodyOwner(page, profile);
    const source = reference.cases[profile];
    // The native surface provides the ID, including when there is no built-in body element.
    expect(observed).toEqual(profile === 'tooltip'
      ? { ...source, description: { hasId: true, resolves: true } } : source);
  });
}

for (const profile of popupBodyCaches) {
  test(`${profile} keeps user input and applies direct body cache and lifetime rules`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/popup-body.client.ts' });

    expect(await observePopupBodyCache(page)).toEqual(reference.cases[profile]);
  });
}

for (const profile of popupBodyGates) {
  test(`${profile} preserves the trigger gate while its owner can open a direct body`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/popup-body.client.ts' });

    expect(await observePopupBodyGate(page)).toEqual(reference.cases[profile]);
  });
}

test('reacquires the authored body when the shared popup reopens', async ({ page }) => {
  await page.goto('/select-components-hydration.html?profile=shared');
  await page.addScriptTag({ type: 'module', url: '/popup-body.client.ts' });

  expect(await observeSharedPopupBody(page)).toEqual(reference.cases.shared);
});

test('uses the authored dialog label and drops IDs for replaced confirmation sections', async ({ page }) => {
  await page.goto('/select-components-hydration.html?profile=popover');
  await page.addScriptTag({ type: 'module', url: '/popup-body.client.ts' });
  const dialog = page.getByRole('dialog', { name: 'Popover details' });
  await expect(dialog).toBeVisible();
  await page.locator('#popup-body-next').evaluate((button: HTMLButtonElement) => button.click());
  await expect(dialog.getByRole('button', { name: 'Authored' })).toBeVisible();

  await page.goto('/select-components-hydration.html?profile=popconfirm');
  await page.addScriptTag({ type: 'module', url: '/popup-body.client.ts' });
  const confirmation = page.getByRole('dialog');
  await expect(confirmation).toHaveAttribute('aria-labelledby', /-title$/);
  await page.locator('#popup-body-next').evaluate((button: HTMLButtonElement) => button.click());
  await expect(confirmation.getByRole('button', { name: 'Authored' })).toBeVisible();
  await expect(confirmation).not.toHaveAttribute('aria-labelledby');
  await expect(confirmation.getByRole('button', { name: 'Confirm' })).toHaveCount(0);
});

for (const serverState of [undefined, 'open', 'forced'] as const) {
  test(`hydrates the direct body in the ${serverState ?? 'closed'} state`, async ({ page }) => {
    const cacheDir = await mkdtemp(join(tmpdir(), 'antd-popup-body-'));
    let server: ViteDevServer | undefined;
    try {
      const config = new URL('../vite.config.ts', import.meta.url);
      server = await createServer({
        configFile: fileURLToPath(config),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir
      });
      const fixture = new URL('../fixtures/popup-body.server.ts', import.meta.url);
      const module = await server.ssrLoadModule(fileURLToPath(fixture));
      const render: typeof renderPopupBody = module.renderPopupBody;
      const params = new URLSearchParams({ profile: 'popover-cache', hydrate: '' });
      if (serverState) params.set('serverState', serverState);
      await page.goto(`/select-components-hydration.html?${params}`);
      const root = page.locator('#root');
      await root.evaluate((node, { head, body }) => {
        document.head.insertAdjacentHTML('beforeend', head);
        node.innerHTML = body;
      }, render('popover-cache', { serverState }));
      const trigger = page.locator('#popup-body-trigger');
      const original = await trigger.elementHandle();
      await trigger.focus();
      await page.addScriptTag({ type: 'module', url: '/popup-body.client.ts' });

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(trigger).toBeFocused();
      if (serverState) {
        const panel = page.locator('.popup-body-probe');
        await expect(panel).toHaveText('DirectSSRToken');
        if (serverState === 'open') await expect(panel).toBeVisible();
        else await expect(panel).toBeHidden();
      }
      else {
        expect(await observePopupBodyCache(page)).toEqual(reference.cases['popover-cache']);
      }
      expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);
      await original.dispose();
    }
    finally {
      await server?.close();
      await rm(cacheDir, { force: true, recursive: true });
    }
  });
}
