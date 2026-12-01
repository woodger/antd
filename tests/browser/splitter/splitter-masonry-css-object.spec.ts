import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Locator } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import splitterCase from '../fixtures/ant-design-splitter-css-object-reference.json' with { type: 'json' };
import masonryCase from '../fixtures/ant-design-masonry-css-object-reference.json' with { type: 'json' };
import { expect, test } from '../test';

type Parts = Record<string, { selector: string; properties: string[]; }>;

/** Reads the observed CSS properties after the component and the browser apply its layout. */
function readStyles(root: Locator, parts: Parts, itemParent = false) {
  return root.evaluate((element, { parts, itemParent }) => Object.fromEntries(
    Object.entries(parts).map(([slot, { selector, properties }]) => {
      const target = element.querySelector<HTMLElement>(selector);
      const node = slot === 'item' && itemParent ? target?.parentElement : target;
      if (!node) throw new Error(`Missing ${selector}`);

      const values = Object.fromEntries(properties.map(key => [
        key, node.style.getPropertyValue(key)
      ]));
      return [slot, values];
    })
  ), { parts, itemParent });
}

/** Renders the package SSR entry for hydration without leaving a Vite server behind. */
async function renderSplitter() {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-splitter-css-object-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const entry = new URL('../fixtures/splitter-masonry-css-object.server.ts', import.meta.url);
    const { renderCssObjects } = await server.ssrLoadModule(fileURLToPath(entry));
    return renderCssObjects('splitter');
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

/** Prepares a draft and compares later observations to the same input element. */
async function prepareEditor(editor: Locator) {
  await editor.fill('Edited');
  await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 4));
  const original = await editor.elementHandle();

  return () => editor.evaluate((node: HTMLInputElement, before) => ({
    same: node === before,
    focus: node === document.activeElement,
    value: node.value,
    selection: [node.selectionStart, node.selectionEnd]
  }), original);
}

test('Splitter hydrates CSS object styles and keeps size callbacks when dragged and collapsed', async ({
  page
}) => {
  const { head, body } = await renderSplitter();
  await page.goto('/select-components-hydration.html?splitter');
  await page.addScriptTag({ type: 'module', url: '/splitter-masonry-css-object.client.ts' });
  const root = page.locator('#root');
  await expect(root).toHaveAttribute('data-ready', 'true');
  await root.evaluate((element, markup) => {
    document.head.insertAdjacentHTML('beforeend', markup.head);
    element.innerHTML = markup.body;
  }, { head, body });
  const editor = root.locator('#probe-editor');
  const readEditor = await prepareEditor(editor);

  await root.dispatchEvent('hydrate-splitter-css-object');
  await expect(root).toHaveAttribute('data-hydrated', 'true');
  await expect(root.locator('.probe-second')).toHaveCSS('flex-basis', '240px');

  for (const [phase, frame] of splitterCase.frames.styles.entries()) {
    if (phase > 0) {
      await root.locator('#probe-update').dispatchEvent('click');
    }
    await expect(root.locator('#probe-phase')).toHaveText(String(phase));
    expect(await readStyles(root, splitterCase.settings.parts)).toEqual(frame.slots);
    expect(await readEditor()).toEqual(frame.editor);
  }

  const bar = root.getByRole('separator');
  const box = await bar.boundingBox();
  if (!box) throw new Error('Missing Splitter dragger');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(bar).toHaveClass(/\bprobe-active\b/);
  const dragging = await bar.evaluate(node => ({
    outline: node.style.outlineOffset,
    activeStyle: node.style.getPropertyValue('--probe-active-style')
  }));
  expect(dragging).toEqual(splitterCase.frames.dragging);

  await page.mouse.move(x + 40, y);
  await expect(root.locator('.probe-first')).toHaveCSS('flex-basis', splitterCase.frames.dragged[0]);
  await page.mouse.up();
  await expect(root.locator('.probe-second')).toHaveCSS('flex-basis', splitterCase.frames.dragged[1]);
  await expect(bar).not.toHaveClass(/\bprobe-active\b/);
  await root.getByRole('button', { name: 'Toggle start panel', exact: true }).click();
  await expect(root.locator('.probe-first')).toHaveCSS('flex-basis', splitterCase.frames.collapsed[0]);
  await expect(root.locator('.probe-second')).toHaveCSS('flex-basis', splitterCase.frames.collapsed[1]);
  await expect(root.locator('#probe-events')).toHaveText(JSON.stringify(splitterCase.frames.events));
});

test('Masonry applies CSS object styles and moves the same focused editor after remeasurement', async ({
  page
}) => {
  await page.goto('/select-components-hydration.html?masonry');
  await page.addScriptTag({ type: 'module', url: '/splitter-masonry-css-object.client.ts' });
  const root = page.locator('#root');
  const item = root.locator('.probe-item').filter({ has: page.locator('#probe-editor-box') });
  await expect(item).toHaveCSS('top', masonryCase.frames[0].slots.item.top);
  const readEditor = await prepareEditor(root.locator('#probe-editor'));

  for (const [phase, frame] of masonryCase.frames.entries()) {
    if (phase > 0) {
      await root.locator('#probe-update').dispatchEvent('click');
    }
    await expect(root.locator('#probe-phase')).toHaveText(String(phase));
    await expect(item).toHaveCSS('top', frame.slots.item.top);
    expect(await readStyles(root, masonryCase.settings.parts, true)).toEqual(frame.slots);
    expect(await readEditor()).toEqual(frame.editor);
  }
});
