import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../fixtures/ant-design-tag-css-object-reference.json' with { type: 'json' };
import type { renderTagCssObjects } from '../fixtures/tag-css-object.server';
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

/** Renders the package with an SSR cache independent of the client server. */
async function renderFixture() {
  const directory = new URL('../../../.upstream/artifacts/tag-css-object-ssr-', import.meta.url);
  const cache = await mkdtemp(fileURLToPath(directory));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir: cache
    });
    const entry = new URL('../fixtures/tag-css-object.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderTagCssObjects = fixture.renderTagCssObjects;
    return render();
  }
  finally {
    await server?.close();
    await rm(cache, { recursive: true });
  }
}

test('Tag preserves styled nodes through hydration, keyboard input and CSS object updates', async ({
  page
}) => {
  const markup = await renderFixture();
  await page.goto('/select-components-hydration.html?fixture=tag-styles');
  await page.evaluate(({ head, body }) => {
    const target = document.getElementById('root');
    if (!target) {
      throw new Error('Missing Tag hydration target');
    }

    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);
  const close = page.locator('.probe-close');
  await close.focus();
  const readStyles = await observeStyles(page, source.settings.parts);

  await page.addScriptTag({ type: 'module', url: '/tag-css-object.client.ts' });
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
  await expect(close).toBeFocused();
  await page.locator('.probe-checkable').press('Space');
  await page.locator('.probe-option-b').press('Space');
  await close.press('Enter');

  for (const [phase, frame] of source.frames.entries()) {
    await setStylePhase(page, phase);

    const state = await page.evaluate(() => ({
      focused: document.querySelector('.probe-close') === document.activeElement,
      checked: document.querySelector('.probe-checkable')?.classList
        .contains('ant-tag-checkable-checked'),
      selected: Array.from(document.querySelectorAll('.probe-group .ant-tag-checkable-checked'),
        node => node.textContent?.trim()),
      events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null')
    }));
    expect(state, 'Tag state at phase ' + phase).toEqual(frame.state);
    expect(await readStyles(), 'Tag CSS at phase ' + phase).toEqual(frame.slots);
  }
});
