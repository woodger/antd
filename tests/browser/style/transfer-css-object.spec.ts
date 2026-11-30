import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../fixtures/ant-design-transfer-css-object-reference.json' with { type: 'json' };
import type { renderTransferCssObjects } from '../fixtures/transfer-css-object.server';
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

/** Loads the server fixture with its own Vite cache. */
async function renderStyles() {
  const cache = await mkdtemp(join(tmpdir(), 'antd-transfer-css-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir: cache
    });
    const path = fileURLToPath(new URL('../fixtures/transfer-css-object.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderTransferCssObjects = fixture.renderTransferCssObjects;
    return render();
  }
  finally {
    await server?.close();
    await rm(cache, { recursive: true });
  }
}

test('Transfer keeps directional styles, draft, selection, and event order through hydration', async ({
  page
}) => {
  const markup = await renderStyles();
  await page.goto('/select-components-hydration.html?fixture=transfer-styles');
  await page.evaluate(({ head, body }) => {
    const target = document.getElementById('root');
    if (!target) {
      throw new Error('Missing Transfer style fixture root');
    }

    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);
  const left = page.locator('.probe-source');
  const right = page.locator('.probe-target');
  const query = left.getByRole('textbox');
  await query.focus();
  const readHydratedStyles = await observeStyles(page, source.settings.parts);
  const serverStyles = await readHydratedStyles();

  await page.addScriptTag({ type: 'module', url: '/transfer-css-object.client.ts' });
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
  await expect(query).toBeFocused();
  expect(await readHydratedStyles()).toEqual(serverStyles);

  await left.getByRole('checkbox', { name: 'Alpha' }).click();
  await page.getByRole('button', { name: 'Move right', exact: true }).click();
  await expect(right.locator('li[title="Alpha"]')).toBeVisible();
  await left.getByRole('checkbox', { name: 'Beta' }).click();
  await query.fill('et');
  await query.evaluate(node => {
    if (node instanceof HTMLInputElement) {
      node.setSelectionRange(0, 1);
    }
  });
  const readStyles = await observeStyles(page, source.settings.parts);

  for (const [phase, frame] of source.frames.entries()) {
    await setStylePhase(page, phase);
    const state = await query.evaluate(node => {
      if (!(node instanceof HTMLInputElement)) {
        throw new Error('Transfer search has no input');
      }

      return {
        focused: node === document.activeElement,
        query: node.value,
        selection: [node.selectionStart, node.selectionEnd],
        checked: Array.from(document.querySelectorAll('.probe-source li input:checked'),
          input => input.closest('li')?.title),
        target: Array.from(document.querySelectorAll<HTMLLIElement>(
          '.probe-target .ant-transfer-list-content-item'
        ), row => row.title),
        sides: Array.from(document.querySelectorAll('.probe-transfer .probe-footer'),
          node => node.textContent.trim()),
        events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null')
      };
    });

    expect(state, 'Transfer state at phase ' + phase).toEqual(frame.state);
    expect(await readStyles(), 'Transfer CSS at phase ' + phase).toEqual(frame.slots);
  }
});
