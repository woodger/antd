import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-table-expansion-render-producer-reference.json' with { type: 'json' };
import type { renderExpansionProducer } from '../fixtures/table-expansion-render-producer.server';
import { expansionProducerProfiles, observeExpansionProducer } from '../table-expansion-render-producer-driver';
import { expect, test } from '../test';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/table-expansion-render-producer.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

for (const profile of expansionProducerProfiles) {
  test(`matches computed Table expansion in the ${profile} profile`, async ({ page }) => {
    const reference = source.cases.find(entry => entry.profile === profile);
    if (!reference) {
      throw new Error('Missing Table expansion profile ' + profile);
    }

    await page.goto(`${route}?profile=${profile}`);
    await page.addScriptTag(client);

    expect(await observeExpansionProducer(page, profile)).toEqual(reference.frames);
  });
}

/** Compiles the server fixture against the built package in an isolated Vite cache. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('table-expansion-render-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = fileURLToPath(new URL('../fixtures/table-expansion-render-producer.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(entry);
    const render: typeof renderExpansionProducer = fixture.renderExpansionProducer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('hydrates the original toggle and preserves the forced detail editor', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?profile=retained&hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const button = root.locator('[data-row-key="a"] button');
  const editor = root.locator('input[aria-label="Detail draft"]');
  const [originalButton, originalEditor] = await Promise.all([button.elementHandle(), editor.elementHandle()]);

  try {
    await expect(editor).toBeHidden();
    await button.focus();
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(button).toBeFocused();
    await button.press('Space');
    await expect(editor).toBeVisible();
    expect(await editor.evaluate(node => node.closest('.expanded-content')?.id))
      .toBe(await button.getAttribute('aria-controls'));
    await editor.fill('Preserved draft');
    await button.press('Enter');
    await expect(editor).toBeHidden();
    await button.press('Space');

    await expect(button).toBeFocused();
    await expect(editor).toHaveValue('Preserved draft');
    expect(await button.evaluate((node, before) => node === before, originalButton)).toBe(true);
    expect(await editor.evaluate((node, before) => node === before, originalEditor)).toBe(true);
  }
  finally {
    await Promise.all([originalButton.dispose(), originalEditor.dispose()]);
  }
});
