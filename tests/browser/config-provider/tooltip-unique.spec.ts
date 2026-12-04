import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-config-tooltip-unique.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeConfigTooltipUnique } from './tooltip-unique-driver';

const html = '/select-components-hydration.html';
const script = { type: 'module', url: '/config-tooltip-unique.client.ts' };

test.use({ viewport: { width: 960, height: 720 } });

/** Applies the existing reactive owner styling to the shared panel. */
function expectedToggle() {
  const expected = structuredClone(reference.toggle);
  const [, revised] = expected.frames;
  const [panel] = revised.panels;
  expect(panel).toMatchObject({ shared: true, revised: false });
  panel.revised = true;
  return expected;
}

for (const mode of ['scopes', 'toggle'] as const) {
  test(`ConfigProvider tooltip.unique matches React for ${mode}`, async ({ page }) => {
    await page.goto(`${html}?mode=${mode}`);
    await page.addScriptTag(script);

    const expected = mode === 'toggle' ? expectedToggle() : reference.scopes;
    expect(await observeConfigTooltipUnique(page, mode)).toEqual(expected);

    if (mode === 'scopes') {
      for (const name of ['outer', 'inner', 'standalone']) {
        const id = `config-tip-${name}`;
        await expect(page.locator(`#config-trigger-${name}`)).toHaveAttribute('aria-describedby', id);
        await expect(page.locator(`#${id}`)).toBeVisible();
      }
    }
  });
}

test('ConfigProvider hydrates a shared tooltip with the original focused editor', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-config-tooltip-unique-'));
  const viteConfig = new URL('../vite.config.ts', import.meta.url);
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(viteConfig),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = new URL('../fixtures/config-tooltip-unique.server.ts', import.meta.url);
    const { renderConfigTooltipUnique } = await server.ssrLoadModule(fileURLToPath(entry));
    const { head, body } = renderConfigTooltipUnique();
    await page.goto(`${html}?hydrate`);
    await page.addScriptTag(script);

    const root = page.locator('#root');
    await expect(root).toHaveAttribute('data-hydration-ready', 'true');
    await root.evaluate((node, markup) => {
      document.head.insertAdjacentHTML('beforeend', markup.head);
      node.innerHTML = markup.body;
    }, { head, body });
    const field = root.locator('#config-unique-draft');
    const before = await field.elementHandle();
    const popup = page.locator('#config-tip-toggle');

    await field.focus();
    await field.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 4, 'backward'));
    await expect(popup).toHaveCount(0);

    await root.dispatchEvent('hydrate-config-tooltip-unique');

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(popup).toBeVisible();
    await expect(popup).toHaveAttribute('data-ant-tooltip-unique', '');
    expect(await field.evaluate((node: HTMLInputElement, previous) => ({
      retained: node === previous,
      focused: node === document.activeElement,
      selection: [node.selectionStart, node.selectionEnd, node.selectionDirection]
    }), before)).toEqual({ retained: true, focused: true, selection: [1, 4, 'backward'] });
    await expect(root.locator('#config-trigger-toggle'))
      .toHaveAttribute('aria-describedby', 'config-tip-toggle');
    await before?.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
