import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-tabs-more-trigger-events-reference.json' with { type: 'json' };
import type { renderTabsMoreTriggerEvents } from '../fixtures/tabs-more-trigger-events.server';
import registry from '../../porting-registry';
import { observeTabsMoreTriggerEvents } from './tabs-more-trigger-events-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone
});

for (const profile of ['events', 'replace'] as const) {
  test(`Tabs More forwards the upstream trigger events for ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/tabs-more-trigger-events.client.ts' });

    expect(await observeTabsMoreTriggerEvents(page, profile)).toEqual(reference.cases[profile]);
  });
}

test('keeps the native blur and the click when a request removes the focused button', async ({ page }) => {
  await page.goto('/select-components-hydration.html?profile=remove');
  await page.addScriptTag({ type: 'module', url: '/tabs-more-trigger-events.client.ts' });

  const before = reference.cases.remove;
  const [request, click] = before.remove;
  // React suppresses focus events during removal. The browser dispatches blur on the native button.
  const blur = {
    event: 'blur', listener: 'first', button: true, connected: true,
    target: 'button', prevented: false, native: true
  };

  expect(await observeTabsMoreTriggerEvents(page, 'remove')).toEqual({
    ...before, remove: [request, blur, click]
  });
});

test('hydrated Tabs More receives the same events on its server button', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-tabs-more-trigger-events-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const modulePath = fileURLToPath(new URL('../fixtures/tabs-more-trigger-events.server.ts', import.meta.url));
    const module = await server.ssrLoadModule(modulePath);
    const render: typeof renderTabsMoreTriggerEvents = module.renderTabsMoreTriggerEvents;
    await page.goto('/select-components-hydration.html?profile=events&hydrate');
    const root = page.locator('#root');
    await root.evaluate((node, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, render('events'));
    const trigger = root.locator('.ant-tabs-nav-more');
    const original = await trigger.elementHandle();
    const outside = page.locator('#more-events-outside');
    await outside.focus();
    await page.addScriptTag({ type: 'module', url: '/tabs-more-trigger-events.client.ts' });

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(outside).toBeFocused();
    expect(await observeTabsMoreTriggerEvents(page, 'events')).toEqual(reference.cases.events);
    expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);
    await original.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
