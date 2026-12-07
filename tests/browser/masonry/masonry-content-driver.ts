import type { Page } from '@playwright/test';

/** Detects a committed content revision and the dependent position in the same column. */
function masonryContentReady({ revision, height }: { revision: number; height: number; }) {
  const fixture = document.querySelector('[data-masonry-content-fixture]');
  const growing = fixture?.querySelector('[data-masonry-fragment="grow"]');
  const editor = growing?.closest('.ant-masonry-item');
  const next = fixture?.querySelector('[data-masonry-fragment="next"]')?.closest('.ant-masonry-item');
  if (!editor || !next || !growing) {
    return false;
  }

  const editorBox = editor.getBoundingClientRect();
  const nextBox = next.getBoundingClientRect();
  return editor.textContent?.startsWith(`Item ${revision}: `)
    && growing.getBoundingClientRect().height === height
    && nextBox.top - editorBox.bottom === 12;
}

/** Reads each direct cell's authored content and box relative to its layout root. */
function readMasonryCells(element: Element) {
  const root = element.getBoundingClientRect();
  return [...element.querySelectorAll(':scope > .ant-masonry-item')].map(cell => {
    const { x, y, width, height } = cell.getBoundingClientRect();
    const fragments = [...cell.querySelectorAll('[data-masonry-fragment]')];

    return {
      text: cell.textContent,
      fragments: fragments.map(node => node.getAttribute('data-masonry-fragment')),
      box: [x - root.x, y - root.y, width, height]
    };
  });
}

/** Replaces the cell data, resizes a descendant, and reads the retained native input. */
export async function observeMasonryContent(page: Page) {
  const root = page.locator('[data-masonry-content-fixture] .ant-masonry');
  const edit = page.getByRole('button', { name: 'Replace Masonry content', exact: true });
  const grow = page.getByRole('button', { name: 'Grow Masonry content', exact: true });
  const field = page.getByRole('textbox', { name: 'Masonry content draft', exact: true });
  const output = page.locator('[data-masonry-layout]');
  await page.waitForFunction(masonryContentReady, { revision: 0, height: 20 });
  const initial = await root.evaluate(readMasonryCells);
  const original = await field.elementHandle();
  await field.fill('retained draft');
  await field.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 6, 'backward'));

  await edit.dispatchEvent('click');

  await page.waitForFunction(masonryContentReady, { revision: 1, height: 20 });
  const updated = await root.evaluate(readMasonryCells);

  await grow.dispatchEvent('click');

  await page.waitForFunction(masonryContentReady, { revision: 1, height: 64 });
  const resized = await root.evaluate(readMasonryCells);
  const layouts = await output.evaluate(async node => {
    // Observer callbacks may have queued a layout notification for the next frame.
    await new Promise<void>(resolve => requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    }));
    return JSON.parse(node.textContent ?? '[]') as [string | number, number, boolean][][];
  });
  const draft = await field.evaluate((node: HTMLInputElement, old) => ({
    value: node.value,
    selection: [node.selectionStart, node.selectionEnd, node.selectionDirection],
    focused: document.activeElement === node,
    retained: node === old
  }), original);
  await original?.dispose();

  return { initial, updated, resized, layouts, draft };
}
