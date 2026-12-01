import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ElementHandle, Locator, Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-descriptions-content-reference.json' with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

const editorLabel = 'Project name';

/** Enters a draft before capturing the nodes that must survive updates and hydration. */
async function prepareDraft(root: Locator, value: string) {
  const editor = root.getByRole('textbox', { name: editorLabel, exact: true });
  await editor.fill(value);
  await editor.evaluate(node => (node as HTMLInputElement).setSelectionRange(2, 6));

  return Promise.all([
    root.locator('table').elementHandle(),
    root.locator('td:has(input[name="draft"])').elementHandle(),
    editor.elementHandle()
  ]);
}

/** Reads the cell layout together with the live state and identity of the edited field. */
function readFrame(root: Locator, original: ElementHandle[]) {
  return root.evaluate((node, original) => {
    const table = node.querySelector('table');
    const editor = table?.querySelector('input');
    return {
      title: node.querySelector('.ant-descriptions-title')?.textContent,
      extra: node.querySelector('.ant-descriptions-extra')?.textContent,
      rows: Array.from(table?.rows ?? [], row => Array.from(row.cells, cell =>
        [cell.tagName, cell.colSpan, cell.textContent]
      )),
      draft: [editor?.value, editor?.selectionStart, editor?.selectionEnd],
      focus: editor === document.activeElement,
      same: [table, editor?.closest('td'), editor].map((node, index) => node === original[index])
    };
  }, original);
}

/** Supplies fresh package SSR output before the browser starts its client module. */
async function insertServerMarkup(page: Page, sample: number) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-descriptions-content-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const entry = fileURLToPath(new URL('../fixtures/descriptions-content.server.ts', import.meta.url));
    const { renderDescriptionsContent } = await server.ssrLoadModule(entry);
    const { body, head }: { body: string; head: string; } = renderDescriptionsContent(sample);
    await page.locator('#root').evaluate((node, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, { body, head });
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

for (const [index, { profile, frames, form }] of reference.cases.entries()) {
  for (const hydrate of [false, true]) {
    const label = [profile.layout, profile.bordered ? 'bordered' : 'plain', profile.direction];
    const operation = hydrate ? 'hydrates' : 'renders';
    test(`${operation} structured Descriptions and keeps its draft in ${label.join(' ')}`,
      async ({ page }) => {
        const url = '/select-components-hydration.html?case=' + index;
        await page.goto(url + (hydrate ? '&hydrate' : ''));
        await page.evaluate(dir => { document.documentElement.dir = dir; }, profile.direction);
        const root = page.locator('.probe-descriptions');
        const module = { type: 'module', url: '/descriptions-content.client.ts' };
        if (hydrate) {
          await insertServerMarkup(page, index);
        }
        else {
          await page.addScriptTag(module);
        }

        const original = await prepareDraft(root, form.value);
        if (hydrate) {
          await page.addScriptTag(module);
          await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
        }

        await expect.poll(() => readFrame(root, original)).toEqual(frames[0]);
        await setStylePhase(page, 1);
        await expect.poll(() => readFrame(root, original)).toEqual(frames[1]);

        await root.getByRole('button', { name: 'Copy', exact: true }).press('Enter');
        await expect(page.locator('#probe-presses')).toHaveText(String(form.presses));
        const data = await page.locator('#probe-form').evaluate(form => {
          const entries = new FormData(form as HTMLFormElement);
          return entries.get('draft');
        });
        expect(data).toBe(form.value);
      }
    );
  }
}
