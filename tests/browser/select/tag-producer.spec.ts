import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-tag-producer-reference.json' with { type: 'json' };
import type { renderTagProducer } from '../fixtures/tag-producer.server';
import { expect, test } from '../test';
import { observeTagProducer, tagProducerFamilies, tagProducerProfiles, type TagProducerFamily } from './tag-producer-driver';

const { viewport, locale, timeZone } = reference.reference;
const pagePath = '/select-components-hydration.html';
const clientModule = { type: 'module', url: '/tag-producer.client.ts' };
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

/** Resolves a case by its public component and scenario. */
function sourceCase(family: TagProducerFamily, profile: typeof tagProducerProfiles[number]) {
  const entry = reference.cases.find(item => item.family === family && item.profile === profile);
  if (!entry) {
    throw new Error(`Missing the React tag capture for ${family}/${profile}`);
  }
  return { before: entry.before, after: entry.after };
}

/** Loads the real package's server renderer without sharing Vite's live browser cache. */
async function serverMarkup(family: TagProducerFamily) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-tag-producer-'));
  let server: ViteDevServer | undefined;
  try {
    const configUrl = new URL('../vite.config.ts', import.meta.url);
    server = await createServer({
      configFile: fileURLToPath(configUrl),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const fixtureUrl = new URL('../fixtures/tag-producer.server.ts', import.meta.url);
    const fixturePath = fileURLToPath(fixtureUrl);
    const fixture = await server.ssrLoadModule(fixturePath);
    const render: typeof renderTagProducer = fixture.renderTagProducer;
    return render(family);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

for (const family of tagProducerFamilies) {
  for (const profile of tagProducerProfiles) {
    test(`${family} matches the React tag producer in the ${profile} profile`, async ({ page }) => {
      await page.goto(`${pagePath}?family=${family}&profile=${profile}`);
      await page.addScriptTag(clientModule);

      expect(await observeTagProducer(page, profile)).toEqual(sourceCase(family, profile));
    });
  }

  test(`${family} hydrates produced tags and keeps the native editor and its focus`, async ({ page }) => {
    const markup = await serverMarkup(family);
    await page.goto(`${pagePath}?family=${family}&profile=fixed&hydrate`);
    const root = page.locator('#root');
    await root.evaluate((target, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      target.innerHTML = body;
    }, markup);
    const editor = page.getByRole('combobox', { name: 'Tag producer' });
    const remove = page.getByRole('button', { name: 'Remove selected tag' });
    const summary = page.locator('[data-produced-tag="summary"]');
    const [beforeEditor, beforeRemove, beforeSummary] = await Promise.all([
      editor.elementHandle(), remove.elementHandle(), summary.elementHandle()
    ]);
    await editor.focus();

    try {
      await page.addScriptTag(clientModule);

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(editor).toBeFocused();
      expect(await editor.evaluate((node, before) => node === before, beforeEditor)).toBe(true);
      expect(await remove.evaluate((node, before) => node === before, beforeRemove)).toBe(true);
      expect(await summary.evaluate((node, before) => node === before, beforeSummary)).toBe(true);
      expect(await observeTagProducer(page, 'fixed')).toEqual(sourceCase(family, 'fixed'));
    }
    finally {
      await Promise.all([beforeEditor.dispose(), beforeRemove.dispose(), beforeSummary.dispose()]);
    }
  });

  test(`${family} measures produced tags and hides the summary when all fit`, async ({ page }) => {
    await page.goto(`${pagePath}?family=${family}&profile=responsive`);
    await page.addScriptTag(clientModule);
    const control = page.locator('.tag-producer-control');
    const editor = control.getByRole('combobox', { name: 'Tag producer' });
    const buttons = control.getByRole('button', { name: 'Remove selected tag' });
    const summary = control.locator('[data-produced-tag="summary"]');
    await editor.focus();
    await expect.poll(() => summary.evaluate(node => Boolean(node.closest('[inert]')))).toBe(false);
    await expect(buttons).not.toHaveCount(3);

    await control.evaluate(node => { node.style.width = '650px'; });

    await expect(buttons).toHaveCount(3);
    await expect.poll(() => summary.evaluate(node => Boolean(node.closest('[inert]')))).toBe(true);
    await expect(editor).toBeFocused();
  });
}
