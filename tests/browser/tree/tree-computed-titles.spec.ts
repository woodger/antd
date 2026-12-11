import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-tree-computed-title-reference.json'
  with { type: 'json' };
import type { renderComputedTreeTitles } from '../fixtures/tree-computed-titles.server';
import { expect, test } from '../test';
import { observeComputedSelection, observeComputedTree } from './tree-computed-titles-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Готовит серверную разметку из свежего пакета. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const entry = new URL('../fixtures/tree-computed-titles.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderComputedTreeTitles = fixture.renderComputedTreeTitles;
    return render();
  }
  finally {
    await server.close();
  }
}

test('Tree matches computed source titles, node precedence and selection', async ({ page }) => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
  });
  await page.goto('/select-components-hydration.html?profile=tree');
  await page.addScriptTag({ type: 'module', url: '/tree-computed-titles.client.ts' });

  expect(await observeComputedTree(page)).toEqual(reference.profiles.tree.view);
});

for (const profile of ['plain', 'labeled', 'single'] as const) {
  test(`TreeSelect matches computed source labels for ${profile} values`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/tree-computed-titles.client.ts' });

    expect(await observeComputedSelection(page, profile)).toEqual(reference.profiles[profile].view);
    if (profile === 'plain') {
      expect(reference.profiles.plain.intermediate).toContain(0);
      await expect(page.getByRole('button', { name: / false$/ })).toHaveCount(1);
    }
    else {
      expect(reference.profiles[profile].intermediate).toEqual([]);
    }
  });
}

test('TreeSelect hydrates computed labels and retains a returned snippet after removal', async ({ page }, testInfo) => {
  const markup = await serverMarkup(testInfo.outputPath('ssr-cache'));
  await page.goto('/select-components-hydration.html?profile=labeled&hydrate');
  const root = page.locator('#root');
  await root.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);

  const editor = page.getByRole('combobox', { name: 'Computed selection', exact: true });
  const original = await editor.elementHandle();
  await editor.focus();
  try {
    await page.addScriptTag({ type: 'module', url: '/tree-computed-titles.client.ts' });
    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(editor).toBeFocused();
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);

    expect(await observeComputedSelection(page, 'labeled')).toEqual(reference.profiles.labeled.view);
    const saved = page.locator('[data-computed-saved] [data-computed-glyph]');
    await expect(saved).toHaveAttribute('data-computed-glyph', '1');
    await page.locator('#computed-titles-unmount').click();

    await expect(editor).toHaveCount(0);
    await expect(saved).toHaveAttribute('data-computed-glyph', '1');
  }
  finally {
    await original.dispose();
  }
});
