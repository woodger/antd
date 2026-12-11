import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-tabs-more-completion-reference.json' with { type: 'json' };
import type { renderTabsMoreCompletion } from '../fixtures/tabs-more-completion.server';
import registry from '../../porting-registry';
import {
  observeTabsMoreCompletion, tabsMoreCompletionCss, tabsMoreCompletionProfiles
} from './tabs-more-completion-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'no-preference'
});

for (const profile of tabsMoreCompletionProfiles) {
  test(`Tabs More follows the upstream visibility and timing for ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addStyleTag({ content: tabsMoreCompletionCss });
    await page.addScriptTag({ type: 'module', url: '/tabs-more-completion.client.ts' });

    expect(await observeTabsMoreCompletion(page, profile)).toEqual(reference.cases[profile]);
  });
}

test('reports the initial Trigger default once after hydrating the More button', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-tabs-more-completion-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const modulePath = fileURLToPath(new URL('../fixtures/tabs-more-completion.server.ts', import.meta.url));
    const module = await server.ssrLoadModule(modulePath);
    const render: typeof renderTabsMoreCompletion = module.renderTabsMoreCompletion;
    const profile = 'trigger-default';
    await page.goto(`/select-components-hydration.html?profile=${profile}&hydrate`);
    const root = page.locator('#root');
    await root.evaluate((node, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, render(profile));
    const trigger = root.locator('.ant-tabs-nav-more');
    const original = await trigger.elementHandle();
    const outside = page.locator('#tabs-more-completion-outside');
    await outside.focus();
    await page.addScriptTag({ type: 'module', url: '/tabs-more-completion.client.ts' });

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(outside).toBeFocused();
    expect(await observeTabsMoreCompletion(page, profile)).toEqual(reference.cases[profile]);
    expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);
    await original.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
