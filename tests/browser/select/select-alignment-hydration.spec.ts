import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-select-alignment-reference.json' with { type: 'json' };
import { selectAlignmentDefaultViewport } from '../fixtures/select-alignment-cases';
import { readSelectAlignment, settleSelectAlignment } from '../select-alignment-probe';
import { expect, test } from '../test';

test.use({ viewport: selectAlignmentDefaultViewport });

test('AutoComplete hydrates local direction and realigns the same focused field', async ({ page }) => {
  const expected = reference.cases.find(entry => entry.name === 'auto-complete-local-direction');
  if (!expected?.steps[0]) {
    throw Error('Missing the AutoComplete local-direction capture');
  }

  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-select-alignment-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/select-alignment-hydration.server.ts', import.meta.url);
    const { renderSelectAlignmentFixture } = await server.ssrLoadModule(fileURLToPath(fixture));
    const { body, head } = renderSelectAlignmentFixture();
    await page.goto('/select-components-hydration.html');
    await page.addScriptTag({ type: 'module', url: '/select-alignment-hydration.client.ts' });
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration-ready', 'true');
    await target.evaluate((node, html) => {
      document.head.insertAdjacentHTML('beforeend', html.head);
      node.innerHTML = html.body;
    }, { body, head });

    const editor = target.getByRole('combobox', { name: 'Popup alignment' });
    const popup = target.locator('.select-alignment-popup');
    await expect(editor).toHaveAttribute('aria-expanded', 'false');
    await expect(editor).toHaveAttribute('dir', 'ltr');
    await expect(popup).toHaveCount(0);
    const originalEditor = await editor.elementHandle();
    await editor.focus();

    await target.dispatchEvent('hydrate-select-alignment');
    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await expect(editor).toHaveAttribute('aria-expanded', 'true');
    await expect(editor).toBeFocused();
    await editor.fill('Ci');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(0, 1));
    await page.evaluate(settleSelectAlignment);
    expect(await page.evaluate(readSelectAlignment)).toMatchObject({
      geometry: expected.initial.geometry,
      editor: expected.initial.editor
    });
    const initialPopup = await popup.elementHandle();

    await target.getByRole('button', { name: 'Apply alignment step' }).dispatchEvent('click');
    await page.evaluate(settleSelectAlignment);
    expect(await page.evaluate(readSelectAlignment)).toMatchObject({
      geometry: expected.steps[0].geometry,
      editor: expected.steps[0].editor
    });
    expect(await editor.evaluate((node, before) => node === before, originalEditor)).toBe(true);
    expect(await popup.evaluate((node, before) => node === before, initialPopup)).toBe(true);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
