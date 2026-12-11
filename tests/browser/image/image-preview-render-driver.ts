// Сравнивает данные рендеров, навигацию и загрузку узлов просмотра.
import type { Locator, Page } from '@playwright/test';

const svg = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2296%22 height=%2264%22%3E%3C/svg%3E';
export const previewRendererViewport = { width: 960, height: 720 };
export const previewRendererFirst = `${svg}#first`;
export const previewRendererSecond = `${svg}#second`;
export const previewRendererFallback = `${svg}#fallback`;
export const previewRendererInvalid = 'data:image/png;base64,bm90LWltYWdl';
export const previewRendererOriginal = 'https://image-preview-render.test/original.svg';
export const previewRendererCopy = 'https://image-preview-render.test/copy.svg';
export const previewRendererStyles = { popup: { actions: { outlineOffset: 3 } } };

/** Различает запрос исходного узла и запрос явно подставленного изображения. */
export async function routePreviewRendererImages(page: Page) {
  const requests = new Set<string>();
  await page.route('https://image-preview-render.test/*.svg', route => {
    const path = new URL(route.request().url()).pathname;
    requests.add(path);
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="64"/>'
    });
  });
  return () => [...requests];
}

/** Снимает первый проход по открытию и последовательность пользовательских событий. */
async function readTrace(page: Page) {
  await page.locator('[data-read-viewer-trace]').dispatchEvent('click');
  const output = await page.locator('[data-viewer-trace]').textContent();
  return JSON.parse(output ?? 'null') as {
    order: string[];
    events: (string | number | boolean)[][];
  };
}

/** Сохраняет пользовательский фокус, пока тест меняет свойства владельца. */
async function selectMode(page: Page, mode: string) {
  await page.locator('#viewer-render-mode').evaluate((select: HTMLSelectElement, value) => {
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, mode);
  await page.locator(`#viewer-render-fixture[data-mode="${mode}"]`).waitFor();
}

/** Снимает атрибуты копий и семантику панели без служебных классов фреймворка. */
async function readViewer(viewer: Locator) {
  return viewer.evaluate(node => {
    const picture = node.querySelector<HTMLImageElement>('[data-viewer-copy]');
    const body = node.querySelector('.ant-image-preview-body');
    const toolbar = node.querySelector<HTMLElement>('[data-toolbar-copy]');
    const counter = node.querySelector('.ant-image-preview-progress');
    const draft = node.querySelector<HTMLInputElement>('[data-viewer-editor]');
    const info = (selector: string) =>
      JSON.parse(node.querySelector(selector)?.textContent ?? 'null') as unknown;
    const path = picture?.getAttribute('src')?.split(/[/#]/).at(-1) ?? null;

    return {
      picture: picture ? {
        path,
        alt: picture.getAttribute('alt'),
        outline: picture.style.outlineOffset,
        transform: picture.style.transform,
        classes: ['ant-image-preview-img', 'authored-picture'].every(name =>
          picture.classList.contains(name))
      } : null,
      images: node.querySelectorAll('img').length,
      imageText: Array.from(body?.childNodes ?? [])
        .filter(child => child.nodeType === Node.TEXT_NODE)
        .map(child => child.textContent?.trim() ?? '').join(''),
      imageInfo: info('[data-rendered-image-info]'),
      actionInfo: info('[data-rendered-action-info]'),
      count: counter?.textContent ?? null,
      toolbar: toolbar ? {
        classes: ['ant-image-preview-actions', 'authored-toolbar'].every(name =>
          toolbar.classList.contains(name)),
        outline: toolbar.style.outlineOffset,
        buttons: Array.from(toolbar.querySelectorAll('button')).map(button =>
          [button.getAttribute('aria-label'), button.disabled])
      } : null,
      draft: draft ? {
        value: draft.value,
        selection: [draft.selectionStart, draft.selectionEnd, draft.selectionDirection],
        focused: draft === document.activeElement
      } : null
    };
  });
}

/** Проверяет смену src и fallback только у реально выведенного узла просмотра. */
export async function observeSinglePreviewRenderer(page: Page, requested: () => string[]) {
  const trigger = page.locator('#viewer-trigger img');
  const viewer = page.getByRole('dialog', { name: 'Single viewer' });
  const initial = await readTrace(page);
  await trigger.click();
  await viewer.waitFor();
  const editor = viewer.locator('[data-viewer-editor]');
  await editor.fill('Image draft');
  await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 5, 'backward'));

  const frames = [];
  for (const mode of ['empty', 'copy', 'fallback', 'hidden']) {
    if (mode !== 'empty') {
      await selectMode(page, mode);
    }
    if (mode === 'copy' || mode === 'fallback') {
      const expected = mode === 'copy' ? 'copy.svg' : '#fallback';
      const image = viewer.locator('img[data-viewer-copy]');
      await image.waitFor();
      await image.evaluate(async (node: HTMLImageElement) => {
        try {
          await node.decode();
        }
        catch {
          // В режиме fallback битый узел может смениться после onerror.
        }
      });
      await viewer.locator(`img[src$="${expected}"]`).waitFor();
    }

    frames.push({ mode, view: await readViewer(viewer), requested: requested() });
  }

  const opened = await readTrace(page);
  await viewer.locator('.ant-image-preview-close').click();
  await viewer.waitFor({ state: 'hidden' });
  return { initial, frames, opened, closed: await readTrace(page) };
}

/** Проверяет клавиатурные операции в скопированной панели и переиспользование редактора. */
export async function observeGroupPreviewRenderer(page: Page) {
  const viewer = page.getByRole('dialog', { name: 'Group viewer' });
  const trigger = page.locator('#viewer-trigger img');
  const initial = await readTrace(page);
  await trigger.click();
  await viewer.waitFor();
  const open = await readTrace(page);
  const editor = viewer.locator('[data-viewer-editor]');
  const original = await editor.elementHandle();

  try {
    await editor.fill('Viewer draft');
    await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 6, 'backward'));
    const frames = [{ phase: 'opened', view: await readViewer(viewer), trace: open, sameEditor: true }];

    const steps = [
      { phase: 'zoomed', control: viewer.locator('[data-toolbar-copy] button[aria-label="zoomIn"]'),
        current: 0, scale: 1.5 },
      { phase: 'next', control: viewer.locator('.ant-image-preview-footer > button[aria-label="next"]'),
        current: 1, scale: 1 },
      { phase: 'back', control: viewer.locator('.ant-image-preview-footer > button[aria-label="prev"]'),
        current: 0, scale: 1 }
    ];
    for (const { phase, control, current, scale } of steps) {
      await control.dispatchEvent('click');
      await viewer.locator(`[data-rendered-action-info][data-current="${current}"][data-scale="${scale}"]`)
        .waitFor({ state: 'attached' });
      await page.evaluate(() => new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      ));

      const sameEditor = await editor.evaluate((node, previous) => node === previous, original);
      frames.push({ phase, view: await readViewer(viewer), trace: await readTrace(page), sameEditor });
    }

    await selectMode(page, 'hidden');
    const empty = await readViewer(viewer);
    await viewer.locator('.ant-image-preview-close').click();
    await viewer.waitFor({ state: 'hidden' });

    return { initial, frames, empty, closed: await readTrace(page) };
  }
  finally {
    await original.dispose();
  }
}
