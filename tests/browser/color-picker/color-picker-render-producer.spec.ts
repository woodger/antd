import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-color-picker-render-producer-reference.json' with { type: 'json' };
import { colorProducerPanels, observeColorRenderProducer } from '../color-picker-render-producer-driver';
import type { renderColorProducer } from '../fixtures/color-picker-render-producer.server';
import { expect, test } from '../test';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/color-picker-render-producer.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

for (const panel of colorProducerPanels) {
  test(`matches the source ColorPicker renderers for the ${panel} panel`, async ({ page }) => {
    const reference = source.cases.find(entry => entry.panel === panel);
    if (!reference) {
      throw new Error('Missing ColorPicker renderer case ' + panel);
    }

    await page.goto(`${route}?panel=${panel}`);
    await page.addScriptTag(client);
    await expect(page.getByRole('button', { name: 'Color picker', exact: true })).toBeVisible();

    expect(await observeColorRenderProducer(page, panel)).toEqual(reference.frames);
  });
}

/** Renders through the built package and isolates Vite's SSR state from the browser server. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('color-render-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = fileURLToPath(new URL('../fixtures/color-picker-render-producer.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(entry);
    const render: typeof renderColorProducer = fixture.renderColorProducer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('hydrates the authored popup content and retains its draft and dismissal behavior', async ({ page }) => {
  const html = await serverMarkup();
  await page.goto(`${route}?hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, html);
  const trigger = root.getByRole('button', { name: 'Color picker', exact: true });
  const draft = page.locator('input[aria-label="Palette note"]');
  const original = await draft.elementHandle();

  try {
    await draft.evaluate((field: HTMLInputElement) => {
      field.value = 'Server draft';
      field.setSelectionRange(1, 4);
    });
    await trigger.focus();
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(draft).toBeVisible();
    expect(await draft.evaluate((node, before) => node === before, original)).toBe(true);
    await expect(draft).toHaveValue('Server draft');
    expect(await draft.evaluate((field: HTMLInputElement) =>
      [field.selectionStart, field.selectionEnd])).toEqual([1, 4]);

    await draft.press('Escape');
    await expect(draft).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.locator('[data-color-producer-events]')).toHaveText('["open:false"]');
  }
  finally {
    await original.dispose();
  }
});
