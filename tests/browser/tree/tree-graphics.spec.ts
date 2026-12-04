import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-tree-graphics-reference.json' with { type: 'json' };
import type { renderTreeGraphics } from '../fixtures/tree-graphics.server';
import { expect, test } from '../test';
import { observeTreeGraphics, treeGraphicProfiles, type TreeGraphicProfile } from './tree-graphics-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Reads the matching row and load observations from the published React build. */
function expectedGraphics(profile: TreeGraphicProfile) {
  const result = reference.cases.find(entry => entry.profile === profile.id);
  if (!result) {
    throw new Error('Missing the published Tree graphics measurement for ' + profile.id);
  }
  const { frames, sameRow, sameSelector, draft } = result;
  return { frames, sameRow, sameSelector, draft };
}

for (const profile of treeGraphicProfiles) {
  test(`Tree matches React graphic priorities for ${profile.id}`, async ({ page }) => {
    await page.goto(`/tree-graphics.html?case=${profile.id}`);

    expect(await observeTreeGraphics(page, profile)).toEqual(expectedGraphics(profile));
  });
}

test('Tree keeps keyboard expansion for a node with a suppressed pointer switcher', async ({ page }) => {
  await page.goto('/tree-graphics.html?case=tree&phase=computed');
  const tree = page.getByRole('tree');
  const branch = tree.getByRole('treeitem', { name: 'Own branch', exact: true });
  await expect(branch.locator('[data-ant-tree-switcher]')).toHaveCount(0);
  await expect(branch).toHaveAttribute('aria-expanded', 'false');

  await tree.press('End');
  await tree.press('ArrowRight');

  await expect(tree).toBeFocused();
  await expect(branch).toHaveAttribute('aria-expanded', 'true');
  await expect(tree.getByRole('treeitem', { name: 'Nested', exact: true })).toBeVisible();
  await expect(page.locator('#tree-graphics-events')).toHaveText('["expand:own:true"]');
});

/** Compiles the public package through the server renderer with a separate Vite cache. */
async function serverMarkup(profile: TreeGraphicProfile) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-tree-graphics-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/tree-graphics.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderTreeGraphics = fixture.renderTreeGraphics;
    const { body, head } = render(profile);
    return { body, head };
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true });
  }
}

test('DirectoryTree hydrates composed graphics and keeps the focused selector', async ({ page }) => {
  const profile = treeGraphicProfiles[1];
  const markup = await serverMarkup(profile);
  await page.goto(`/select-components-hydration.html?case=${profile.id}&hydrate`);
  await page.evaluate(({ body, head }) => {
    const host = document.getElementById('root');
    if (!host) {
      throw new Error('Missing the DirectoryTree hydration host');
    }
    document.head.insertAdjacentHTML('beforeend', head);
    host.innerHTML = body;
  }, markup);

  const tree = page.getByRole('tree');
  const graphics = tree.getByRole('treeitem', { name: 'Root', exact: true }).locator('[data-tree-graphic]');
  await expect(graphics).toHaveCount(2);
  const originals = await graphics.elementHandles();
  const selector = await tree.elementHandle();
  await tree.focus();
  try {
    await page.addScriptTag({ type: 'module', url: '/tree-graphics.client.ts' });
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await expect(tree).toBeFocused();
    expect(await tree.evaluate((node, original) => node === original, selector)).toBe(true);
    expect(await graphics.evaluateAll((nodes, before) => nodes.every((node, index) => node === before[index]),
      originals)).toBe(true);

    expect(await observeTreeGraphics(page, profile)).toEqual(expectedGraphics(profile));
  }
  finally {
    await Promise.all([...originals, selector].map(node => node.dispose()));
  }
});
