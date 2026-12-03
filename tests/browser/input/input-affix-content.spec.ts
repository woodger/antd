import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import source from '../../reference/ant-design-input-affix-content.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeAffixes, type AffixGroup } from './input-affix-content-driver';

const html = '/select-components-hydration.html';
const script = { type: 'module', url: '/input-affix-content.client.ts' };
const groups = ['editors', 'pickers'] as const;

test.use({ viewport: { width: 1100, height: 800 } });

for (const group of groups) {
  test(`Composed affixes match React across native actions in ${group}`, async ({ page }) => {
    await page.goto(`${html}?group=${group}`);
    await page.addScriptTag(script);

    expect(await observeAffixes(page, group)).toEqual(source.samples[group]);
  });
}

test.describe('Composed affix hydration', () => {
  let cacheDir: string | undefined;
  let server: Awaited<ReturnType<typeof createServer>> | undefined;
  let renderAffixContent: (group: AffixGroup) => { head: string; body: string; };

  test.beforeAll(async () => {
    cacheDir = await mkdtemp(join(tmpdir(), 'antd-affix-content-'));
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const module = fileURLToPath(new URL('../fixtures/input-affix-content.server.ts', import.meta.url));
    ({ renderAffixContent } = await server.ssrLoadModule(module));
  });

  test.afterAll(async () => {
    try {
      await server?.close();
    }
    finally {
      if (cacheDir) {
        await rm(cacheDir, { recursive: true, force: true });
      }
    }
  });

  for (const group of groups) {
    test(`Keeps the server-rendered field and its prefix in ${group}`, async ({ page }) => {
      const { head, body } = renderAffixContent(group);
      await page.goto(`${html}?group=${group}&hydrate`);
      const root = page.locator('#root');
      await root.evaluate((node, markup) => {
        document.head.insertAdjacentHTML('beforeend', markup.head);
        node.innerHTML = markup.body;
      }, { head, body });
      const name = group === 'editors' ? 'input' : 'range';
      const control = root.locator(`[data-affix-case="${name}"]`);
      const field = control.locator('input').first();
      const fragment = control.locator('[data-affix-fragment]').first();
      await expect(fragment).toHaveText('mark');
      const originalField = await field.elementHandle();
      const originalFragment = await fragment.elementHandle();
      await field.focus();
      await field.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 4, 'backward'));

      await page.addScriptTag(script);

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      expect(await fragment.evaluate((node, previous) => node === previous, originalFragment))
        .toBe(true);
      expect(await field.evaluate((input: HTMLInputElement, previous) => ({
        retained: input === previous,
        focused: document.activeElement === input,
        selection: [input.selectionStart, input.selectionEnd, input.selectionDirection]
      }), originalField)).toEqual({ retained: true, focused: true, selection: [2, 4, 'backward'] });
      await originalField?.dispose();
      await originalFragment?.dispose();
    });
  }
});
