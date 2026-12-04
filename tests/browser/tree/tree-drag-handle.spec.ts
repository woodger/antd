import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-tree-drag-handle-reference.json' with { type: 'json' };
import type { renderTreeDragHandle } from '../fixtures/tree-drag-handle.server';
import { expect, test } from '../test';
import {
  observeTreeDragHandles, treeDragHandleMarkupCss, treeDragHandleProfiles, type TreeDragHandleProfile
} from './tree-drag-handle-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Selects the published layout and drag observations for a profile. */
function expectedHandles(profile: TreeDragHandleProfile) {
  const capture = reference.cases.find(entry => entry.profile === profile.id);
  if (!capture) {
    throw new Error('Missing the published drag handle measurement for ' + profile.id);
  }

  const { frames, draft, retained, events } = capture;
  return { frames, draft, retained, events };
}

for (const profile of treeDragHandleProfiles) {
  test(`Tree matches the published handle content and completes a live drag for ${profile.id}`,
    async ({ page }) => {
      await page.goto(`/tree-drag-handle.html?case=${profile.id}`);

      expect(await observeTreeDragHandles(page, profile)).toEqual(expectedHandles(profile));
    });
}

/** Renders the built package with Vite's server compiler and an isolated cache. */
async function serverMarkup(profile: TreeDragHandleProfile) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-tree-drag-handle-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/tree-drag-handle.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderTreeDragHandle = fixture.renderTreeDragHandle;
    const { body, head } = render(profile, 'markup');
    return { body, head };
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true });
  }
}

test('DirectoryTree hydrates the handle and keeps focus and events on its authored button', async ({ page }) => {
  const profile = treeDragHandleProfiles[1];
  const markup = await serverMarkup(profile);
  await page.goto(`/select-components-hydration.html?case=${profile.id}&phase=markup&hydrate`);
  await page.addStyleTag({ content: treeDragHandleMarkupCss });
  await page.evaluate(({ body, head }) => {
    const target = document.getElementById('root');
    if (!target) {
      throw new Error('Missing the drag handle hydration host');
    }
    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);

  const tree = page.getByRole('tree');
  const rows = tree.getByRole('treeitem');
  const source = rows.first();
  const action = source.getByRole('button', { name: 'Grip action', exact: true });
  const grip = source.locator('[data-drag-handle-part=grip]');
  const original = await action.elementHandle();
  await action.focus();

  try {
    await page.addScriptTag({ type: 'module', url: '/tree-drag-handle.client.ts' });
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await expect(action).toBeFocused();
    expect(await action.evaluate((node, before) => node === before, original)).toBe(true);

    await action.press('Enter');
    await action.click();
    await expect(page.getByLabel('Grip actions')).toHaveText('2');
    await expect(action).toBeFocused();
    await grip.click();

    await expect(tree).toBeFocused();
    await expect(source).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#tree-drag-handle-events')).toHaveText('[]');
  }
  finally {
    await original.dispose();
  }
});
