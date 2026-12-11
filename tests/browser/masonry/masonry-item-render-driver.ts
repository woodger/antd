// Сверяет данные рендера, размеры ячеек и состояние редактора в одном сценарии.
import type { MasonryItemType } from '@woodger/antd';
import type { Page } from '@playwright/test';

export interface MasonryRendererData {
  id: string;
  label: string;
}

export const masonryRendererViewport = { width: 960, height: 760 };
export const masonryRendererWideKey = 9007199254740993n;
export const masonryRendererStyle = { width: 360, fontSize: 16, lineHeight: '20px' };

/** Создаёт разные допустимые значения children и ключ, выходящий за точность number. */
export function createMasonryRendererItems(): MasonryItemType<MasonryRendererData>[] {
  return [
    { key: 0, column: 0, height: 999, data: { id: 'editor', label: 'Editor' } },
    { key: masonryRendererWideKey, column: 1, data: { id: 'side', label: 'Side' }, children: null },
    { key: 'tail', column: 0, data: { id: 'tail', label: 'Tail' }, children: undefined },
    { key: 'zero', column: 1, data: { id: 'zero', label: 'Own zero' }, children: 0 },
    { key: 'false', column: 1, data: { id: 'false', label: 'Own false' }, children: false },
    { key: 'blank', column: 1, data: { id: 'blank', label: 'Own empty string' }, children: '' },
    { key: 'empty', column: 1, data: { id: 'empty', label: 'Own empty array' }, children: [] }
  ];
}

/** Сравнивает серверный контейнер без учёта формата записи нулевой CSS-высоты. */
export function readMasonryRendererMarkup(body: string) {
  return {
    zeroHeight: /\bheight:0(?:px)?(?=[;"'])/.test(body),
    cells: Array.from(body.matchAll(/class="[^"]*\bant-masonry-item\b[^"]*"/g)).length,
    hasComputedContent: body.includes('Computed item content')
  };
}

interface ReadyState {
  columns: number;
  height: number;
  first: 'editor' | 'side';
  renderer: 'base' | 'alternate';
}

/** Ждёт фактическую раскладку, включая следующее за редактором поле после роста. */
async function ready(page: Page, state: ReadyState) {
  await page.waitForFunction(({ columns, first, height, renderer }) => {
    const root = document.querySelector('#masonry-item-render .ant-masonry');
    const cells = root?.querySelectorAll(':scope > .ant-masonry-item');
    if (!root || !cells || cells.length !== 7) {
      return false;
    }

    const grow = root.querySelector('[data-render-grow]');
    const side = root.querySelector('[data-render-side]')?.closest('.ant-masonry-item');
    const editor = grow?.closest('.ant-masonry-item');
    if (!grow || !side || !editor) {
      return false;
    }

    const rootBox = root.getBoundingClientRect();
    const sideBox = side.getBoundingClientRect();
    const expectedWidth = columns === 2 ? 174 : 360;
    const tailSpacing = columns === 1 && first === 'editor' ? sideBox.height + 16 : 8;
    return cells[0] === (first === 'editor' ? editor : side)
      && editor.textContent?.startsWith(`${renderer} Editor ${first === 'editor' ? 0 : 1}:0`)
      && side.textContent?.startsWith(`${renderer} Side ${first === 'editor' ? 1 : 0}:${columns - 1}`)
      && grow.getBoundingClientRect().height === height
      && sideBox.width === expectedWidth
      && sideBox.left - rootBox.left === (columns === 2 ? 186 : 0)
      && cells[2].getBoundingClientRect().top - editor.getBoundingClientRect().bottom === tailSpacing;
  }, state);
}

/** Снимает координаты, содержимое и завершившиеся публичные вызовы после измерения. */
async function frame(page: Page, phase: string) {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
  await page.getByRole('button', { name: 'Read Masonry trace' }).dispatchEvent('click');

  return page.evaluate(phase => {
    const owner = document.getElementById('masonry-item-render');
    const root = owner?.querySelector('.ant-masonry');
    const editor = root?.querySelector<HTMLInputElement>('[data-render-editor]');
    const rootBox = root?.getBoundingClientRect();
    const nodes = Array.from(root?.querySelectorAll(':scope > .ant-masonry-item') ?? []);

    return {
      phase,
      cells: nodes.map(node => {
        const { left, top, width, height } = node.getBoundingClientRect();
        return { text: node.textContent, position: [left - (rootBox?.left ?? 0), top - (rootBox?.top ?? 0)],
          size: [width, height] };
      }),
      draft: editor ? {
        value: editor.value,
        selection: [editor.selectionStart, editor.selectionEnd, editor.selectionDirection],
        focused: document.activeElement === editor
      } : null,
      trace: JSON.parse(owner?.querySelector('output')?.textContent ?? 'null') as unknown
    };
  }, phase);
}

/** Выполняет переходы без пересоздания контейнера или редактора. */
export async function observeMasonryItemRenderer(page: Page) {
  const root = page.locator('#masonry-item-render .ant-masonry');
  const editor = root.locator('[data-render-editor]');
  const state: ReadyState = { columns: 2, height: 20, first: 'editor', renderer: 'base' };
  await ready(page, state);

  // У обеих реализаций одна стартовая позиция курсора перед проверкой перестановки.
  await editor.evaluate((node: HTMLInputElement) => {
    const end = node.value.length;
    node.setSelectionRange(end, end, 'forward');
  });

  const frames = [await frame(page, 'measured')];
  const originals = await Promise.all([root.elementHandle(), editor.elementHandle()]);

  try {
    await editor.fill('Kept draft');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 5, 'backward'));

    await page.getByRole('button', { name: 'Grow rendered cell' }).dispatchEvent('click');
    state.height = 64;
    await ready(page, state);
    frames.push(await frame(page, 'resized'));

    await page.getByRole('button', { name: 'Use one column' }).dispatchEvent('click');
    state.columns = 1;
    await ready(page, state);
    frames.push(await frame(page, 'one-column'));

    await page.getByRole('button', { name: 'Reorder rendered cells' }).dispatchEvent('click');
    state.first = 'side';
    await ready(page, state);
    frames.push(await frame(page, 'reordered'));

    await page.getByRole('button', { name: 'Replace item renderer' }).dispatchEvent('click');
    state.renderer = 'alternate';
    await ready(page, state);
    frames.push(await frame(page, 'renderer-changed'));

    const sameRoot = await root.evaluate((node, before) => node === before, originals[0]);
    const sameEditor = await editor.evaluate((node, before) => node === before, originals[1]);
    return { frames, sameRoot, sameEditor };
  }
  finally {
    for (const original of originals) {
      await original.dispose();
    }
  }
}
