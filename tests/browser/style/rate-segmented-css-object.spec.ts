import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../fixtures/ant-design-rate-segmented-css-object-reference.json'
  with { type: 'json' };
import type { renderRateSegmentedCssObjects } from '../fixtures/rate-segmented-css-object.server';
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

/** Renders the package with a Vite SSR cache isolated from the client server. */
async function renderFixture() {
  const directory = new URL('../../../.upstream/artifacts/rate-segmented-ssr-', import.meta.url);
  const cache = await mkdtemp(fileURLToPath(directory));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir: cache
    });
    const entry = new URL('../fixtures/rate-segmented-css-object.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderRateSegmentedCssObjects = fixture.renderRateSegmentedCssObjects;
    return render();
  }
  finally {
    await server?.close();
    await rm(cache, { recursive: true });
  }
}

test('Rate and Segmented retain styled controls through hydration and match React updates', async ({
  page
}) => {
  const markup = await renderFixture();
  await page.goto('/select-components-hydration.html?fixture=rate-segmented');
  await page.evaluate(({ head, body }) => {
    const target = document.getElementById('root');
    if (!target) {
      throw new Error('Missing Rate and Segmented hydration target');
    }

    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);
  const readStyles = await observeStyles(page, source.settings.parts);

  const view = page.getByRole('radio', { name: 'View', exact: true });
  await view.focus();
  await page.addScriptTag({ type: 'module', url: '/rate-segmented-css-object.client.ts' });
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
  await expect(view).toBeFocused();

  await page.locator('.probe-rate').press('ArrowRight');
  await view.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Edit', exact: true })).toBeFocused();

  for (const [phase, frame] of source.frames.entries()) {
    await setStylePhase(page, phase);

    const state = await page.evaluate(() => {
      const radios = document.querySelectorAll<HTMLInputElement>('.probe-item input');
      const focusedItem = document.activeElement?.closest('.probe-item');
      return {
        rating: document.querySelectorAll('.probe-rate .ant-rate-star-full').length,
        selected: Array.from(radios, node => node.checked),
        focus: focusedItem?.querySelector('.probe-label')?.textContent?.trim(),
        events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null')
      };
    });
    expect(state, 'Rate and Segmented state at phase ' + phase).toEqual(frame.state);
    expect(await readStyles(), 'Rate and Segmented CSS at phase ' + phase).toEqual(frame.slots);
  }
});
