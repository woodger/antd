import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer } from 'vite';
import source from '../../reference/ant-design-input-count-content.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeCountContent } from './input-count-content-driver';

const html = '/select-components-hydration.html';
const script = { type: 'module', url: '/input-count-content.client.ts' };
const { version: _version, revision: _revision, ...expected } = source;

test('Input, TextArea, and Mentions render composed formatter output on edit', async ({ page }) => {
  await page.goto(html);
  await page.addScriptTag(script);

  expect(await observeCountContent(page)).toEqual(expected);
});

const hydrationCases = [
  { field: 'area', count: '.composed-count strong', summary: '2 / 4' },
  { field: 'mentions', count: '.rc-textarea-data-count strong', summary: '2 / 5' }
] as const;
type HydrationCase = (typeof hydrationCases)[number];

/** Verifies that updating the counter after hydration keeps the original focused textarea. */
async function hydrateCount(page: Page, profile: HydrationCase) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-count-content-'));
  let server: Awaited<ReturnType<typeof createServer>> | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const module = fileURLToPath(new URL('../fixtures/input-count-content.server.ts', import.meta.url));
    const { renderCountContent } = await server.ssrLoadModule(module);
    const { head, body } = renderCountContent();
    await page.goto(`${html}?hydrate`);
    const root = page.locator('#root');
    await root.evaluate((node, markup) => {
      document.head.insertAdjacentHTML('beforeend', markup.head);
      node.innerHTML = markup.body;
    }, { head, body });

    const field = root.locator(`textarea[name="${profile.field}"]`);
    const count = root.locator(profile.count).last();
    await expect(count).toHaveText(profile.summary);
    const originalCount = await count.elementHandle();
    const originalField = await field.elementHandle();
    await field.focus();
    await field.evaluate((node: HTMLTextAreaElement) => node.setSelectionRange(0, 2, 'backward'));

    await page.addScriptTag(script);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    expect(await count.evaluate((node, previous) => node === previous, originalCount)).toBe(true);
    expect(await field.evaluate((node: HTMLTextAreaElement, previous) => ({
      retained: node === previous,
      focused: document.activeElement === node,
      selection: [node.selectionStart, node.selectionEnd, node.selectionDirection]
    }), originalField)).toEqual({ retained: true, focused: true, selection: [0, 2, 'backward'] });
    expect(await observeCountContent(page)).toEqual(expected);
    await originalField?.dispose();
    await originalCount?.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

for (const profile of hydrationCases) {
  test(`The ${profile.field} editor and count nodes hydrate in place`, async ({ page }) => {
    await hydrateCount(page, profile);
  });
}
