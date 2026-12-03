import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Locator } from '@playwright/test';
import { createServer } from 'vite';
import source from '../../reference/ant-design-empty-content.json' with { type: 'json' };
import { readEmptyContent } from '../empty-content-metrics';
import { expect, test } from '../test';

const html = '/select-components-hydration.html';
const script = { type: 'module', url: '/empty-content.client.ts' };

/** Edits the native field so a remount or value reset is observable. */
async function editDraft(field: Locator) {
  const original = await field.elementHandle();
  await field.fill('edited draft');
  await field.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 5));

  return {
    read: () => field.evaluate((node: HTMLInputElement, previous) => ({
      value: node.value,
      selection: [node.selectionStart, node.selectionEnd],
      focused: document.activeElement === node,
      retained: node === previous
    }), original),
    dispose: () => original?.dispose()
  };
}

test('Empty preserves ordered contents and the entered draft through a local image override',
  async ({ page }) => {
    await page.goto(html);
    await page.addScriptTag(script);

    const read = () => page.evaluate(readEmptyContent);
    await expect.poll(read).toEqual(source.initial);
    await expect(page.locator('.ant-empty-image')).toHaveAttribute('inert', '');
    await expect(page.getByRole('link', { name: 'Illustration', exact: true })).toHaveCount(0);
    const field = page.getByRole('textbox', { name: 'Empty draft', exact: true });
    const draft = await editDraft(field);

    await page.getByRole('button', { name: 'Update Empty content', exact: true }).dispatchEvent('click');

    await expect.poll(read).toEqual(source.updated);
    expect(await draft.read()).toEqual(source.draft);
    const remove = page.getByRole('button', { name: 'Remove draft', exact: true });

    await remove.dispatchEvent('click');

    await expect(field).toHaveCount(0);
    await expect(remove).toBeFocused();
    expect(await read()).toEqual(source.removed);
    await draft.dispose();
  }
);

test('Empty hydrates structured content without resetting the server-rendered draft', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-empty-content-'));
  let server: Awaited<ReturnType<typeof createServer>> | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const module = fileURLToPath(new URL('../fixtures/empty-content.server.ts', import.meta.url));
    const { renderEmptyContent } = await server.ssrLoadModule(module);
    const { body, head } = renderEmptyContent();
    await page.goto(`${html}?hydrate`);
    const root = page.locator('#root');
    await root.evaluate((node, markup) => {
      document.head.insertAdjacentHTML('beforeend', markup.head);
      node.innerHTML = markup.body;
    }, { body, head });
    const draft = await editDraft(page.getByRole('textbox', { name: 'Empty draft', exact: true }));

    await page.addScriptTag(script);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    expect(await page.evaluate(readEmptyContent)).toEqual(source.initial);
    expect(await draft.read()).toEqual(source.draft);
    await draft.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
