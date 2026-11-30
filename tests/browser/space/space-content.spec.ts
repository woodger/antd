import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ElementHandle, Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-space-content-reference.json' with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Loads one layout direction before mounting or inserting the SSR fixture. */
async function startFixture(page: Page, direction: string, hydrate = false) {
  const path = '/select-components-hydration.html?direction=' + direction;
  await page.goto(path + (hydrate ? '&hydrate' : ''));
  await page.evaluate(direction => { document.documentElement.dir = direction; }, direction);
  await page.addScriptTag({ type: 'module', url: '/space-content.client.ts' });
}

/** Retains the compact controls to detect remounts when their positions change. */
async function compactNodes(page: Page) {
  const selectors = [
    '#probe-compact', '#probe-compact input', '#probe-compact .ant-space-addon',
    '#probe-compact button'
  ];
  return Promise.all(selectors.map(selector => page.locator(selector).elementHandle()));
}

/** Measures flattened positions, edge classes and the native editor's state. */
function readFrame(page: Page, original: ElementHandle[]) {
  return page.evaluate(original => {
    /** Reads rendered wrappers in DOM order, preserving their significant spaces. */
    function items(id: string) {
      const root = document.getElementById(id);
      if (!root) {
        throw new Error('Missing Space root ' + id);
      }

      return Array.from(root.children, node => [
        node.classList.contains('ant-space-item-separator') ? 'separator' : 'item', node.textContent
      ]);
    }

    /** Reads classes that control radii and border overlap, including RTL. */
    function edges(node: Element, prefix: string) {
      return ['first-item', 'last-item', 'item-rtl'].map(name =>
        node.classList.contains(prefix + '-compact-' + name)
      );
    }

    const compact = document.getElementById('probe-compact');
    const editor = compact?.querySelector('input');
    const addon = compact?.querySelector('.ant-space-addon');
    const action = compact?.querySelector('button');
    if (!compact || !editor || !addon || !action) {
      throw new Error('Missing structured Compact controls');
    }

    return {
      space: items('probe-space'),
      keyed: items('probe-keyed'),
      compact: {
        edges: [
          edges(editor, 'ant-input'), edges(addon, 'ant-space-addon'), edges(action, 'ant-btn')
        ],
        editorHeight: getComputedStyle(editor).height,
        addon: addon.textContent,
        ownText: Array.from(compact.childNodes).filter(node => node.nodeType === Node.TEXT_NODE)
          .map(node => node.textContent).join('').trim(),
        draft: [editor.value, editor.selectionStart, editor.selectionEnd],
        focused: document.activeElement === editor,
        same: [compact, editor, addon, action].map((node, index) => node === original[index])
      }
    };
  }, original);
}

/** Edits the real input before inserting two source-defined positions. */
async function verifyUpdates(
  page: Page,
  sample: (typeof reference.cases)[number],
  original: ElementHandle[]
) {
  const editor = page.getByRole('textbox', { name: 'Compact editor', exact: true });
  await editor.fill('Kept draft');
  await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 5));

  await expect.poll(() => readFrame(page, original)).toEqual(sample.frames[0]);
  await setStylePhase(page, 1);
  await expect.poll(() => readFrame(page, original)).toEqual(sample.frames[1]);

  await page.getByRole('button', { name: 'Apply', exact: true }).press('Enter');
  await expect(page.locator('#probe-presses')).toHaveText(String(sample.presses));
}

for (const sample of reference.cases) {
  test('matches nested Space and Compact positions in ' + sample.direction, async ({ page }) => {
    await startFixture(page, sample.direction);
    const original = await compactNodes(page);

    await verifyUpdates(page, sample, original);
  });
}

test('strictly hydrates Compact and updates its positions in place', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-space-content-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/space-content.server.ts', import.meta.url);
    const { renderSpaceContent } = await server.ssrLoadModule(fileURLToPath(fixture));
    const { body, head }: { body: string; head: string; } = renderSpaceContent('rtl');
    await startFixture(page, 'rtl', true);
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration-ready', 'true');
    await target.evaluate((node, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, { body, head });
    const original = await compactNodes(page);
    const editor = page.getByRole('textbox', { name: 'Compact editor', exact: true });
    await editor.focus();

    await target.dispatchEvent('hydrate-space-content');

    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await expect(editor).toBeFocused();
    await verifyUpdates(page, reference.cases[1], original);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
