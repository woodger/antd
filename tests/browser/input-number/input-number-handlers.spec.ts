import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-input-number-handlers-reference.json' with { type: 'json' };
import type { renderInputNumberHandlers } from '../fixtures/input-number-handlers.server';
import registry from '../../porting-registry';
import { expect, test } from '../test';
import { handlerModes, observeInputNumberHandlers } from './input-number-handlers-driver';

test.use({ viewport: reference.reference.viewport, locale: reference.reference.locale });

for (const mode of handlerModes) {
  for (const uncontrolled of [false, true]) {
    const valueSource = uncontrolled ? 'defaultValue' : 'value';
    test(`InputNumber ${mode} keeps the committed value with ${valueSource}`, async ({ page }) => {
      expect(reference.reference).toMatchObject({
        version: registry.upstream.version, revision: registry.upstream.revision,
        repeat: 2, uncontrolledRepeat: 2
      });
      const query = uncontrolled ? `mode=${mode}&uncontrolled` : `mode=${mode}`;
      await page.goto(`/select-components-hydration.html?${query}`);
      await page.addScriptTag({ type: 'module', url: '/input-number-handlers.client.ts' });

      expect(await observeInputNumberHandlers(page)).toEqual(reference.cases[mode]);
    });
  }
}

test('InputNumber strictly hydrates empty handlers and preserves the focused editor', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-input-number-handlers-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/input-number-handlers.server.ts', import.meta.url));
    const render: typeof renderInputNumberHandlers = (await server.ssrLoadModule(path)).renderInputNumberHandlers;
    await page.goto('/select-components-hydration.html?mode=spinner&hydrate');
    const root = page.locator('#root');
    await root.evaluate((node, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, render());
    const input = page.getByRole('spinbutton', { name: 'Quantity' });
    const decrease = page.getByRole('button', { name: 'Decrease value' });
    const placeholder = decrease.locator('.ant-input-number-action-down-inner');
    const [originalInput, originalPlaceholder] = await Promise.all([input.elementHandle(), placeholder.elementHandle()]);
    await input.focus();

    await page.addScriptTag({ type: 'module', url: '/input-number-handlers.client.ts' });
    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(input).toBeFocused();
    expect(await input.evaluate((node, original) => node === original, originalInput)).toBe(true);
    expect(await placeholder.evaluate((node, original) => node === original, originalPlaceholder)).toBe(true);

    await decrease.click();
    await expect(input).toHaveValue('1');
    await expect(input).toBeFocused();
    await Promise.all([originalInput.dispose(), originalPlaceholder.dispose()]);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { force: true, recursive: true });
  }
});
