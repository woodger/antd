import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../fixtures/ant-design-select-option-css-object-reference.json'
  with { type: 'json' };
import type { renderSelectOptionCssObjects } from '../fixtures/select-option-css-object.server';
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

/** Produces the server HTML with an independent Vite cache for hydration. */
async function renderFixture(profile: string) {
  const cache = await mkdtemp(join(tmpdir(), 'antd-select-option-css-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir: cache
    });
    const entry = new URL('../fixtures/select-option-css-object.server.ts', import.meta.url);
    const module = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderSelectOptionCssObjects = module.renderSelectOptionCssObjects;
    return render(profile);
  }
  finally {
    await server?.close();
    await rm(cache, { recursive: true });
  }
}

for (const { profile, frames, afterSelection } of source.cases) {
  test(profile + ' keeps draft, selection and native rows during option style updates', async ({
    page
  }) => {
    const markup = await renderFixture(profile);
    await page.goto('/select-components-hydration.html?fixture=' + profile);
    await page.evaluate(({ head, body }) => {
      const root = document.getElementById('root');
      if (!root) {
        throw new Error('Missing Select option style fixture root');
      }

      document.head.insertAdjacentHTML('beforeend', head);
      root.innerHTML = body;
    }, markup);
    const editor = page.getByRole('combobox', { name: 'Style choices' });
    await editor.focus();
    const before = await editor.elementHandle();

    await page.addScriptTag({ type: 'module', url: '/select-option-css-object.client.ts' });
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await expect(editor).toBeFocused();
    expect(await editor.evaluate((node, original) => node === original, before)).toBe(true);
    await editor.fill('al');
    await expect(page.locator('.probe-option')).toHaveCount(3);
    await editor.press('ArrowDown');
    await editor.evaluate(node => {
      if (node instanceof HTMLInputElement) {
        node.setSelectionRange(1, 2);
      }
    });
    const readStyles = await observeStyles(page, source.settings.parts);

    for (const [phase, frame] of frames.entries()) {
      await setStylePhase(page, phase);
      const state = await editor.evaluate(node => {
        if (!(node instanceof HTMLInputElement)) {
          throw new Error('Select option styles fixture has no input');
        }

        const active = document.querySelector('.probe-option.ant-select-item-option-active');
        const rows = document.querySelectorAll('.probe-option');
        const log = document.getElementById('probe-events');

        return {
          focused: node === document.activeElement,
          query: node.value,
          selection: [node.selectionStart, node.selectionEnd],
          active: active?.textContent.trim(),
          rows: Array.from(rows, option => option.textContent.trim()),
          events: JSON.parse(log?.textContent ?? 'null')
        };
      });

      expect(state, 'State at phase ' + phase).toEqual(frame.state);
      expect(await readStyles(), 'Option CSS at phase ' + phase).toEqual(frame.slots);
    }

    await editor.press('Enter');
    await expect(page.locator('#probe-events')).toHaveText(JSON.stringify(afterSelection));
  });
}
