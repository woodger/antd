// Сопоставляет колбэки, доступность и жизненный цикл загружаемого изображения.
import type { Page } from '@playwright/test';

export const imageProgressSource = 'https://image-progress.test/computed.svg';
export const imageProgressViewport = { width: 960, height: 720 };
export const imageProgressModes = ['rounded', 'clamped', 'busy', 'zero', 'hidden', 'resumed'] as const;
export type ImageProgressMode = typeof imageProgressModes[number];
export const imageProgressPercents = { rounded: 32.6, clamped: 112.2, busy: NaN, zero: -5, hidden: 7 };
export const imageProgressStyles = {
  placeholder: { progress: { rail: {
    height: 7,
    '--progress-percent': '3%',
    '--test-rail-marker': 'original'
  } } }
};

/** Отдаёт изображение без внешней сети и считает запросы после снятия заставки. */
export async function routeImageProgressSource(page: Page) {
  let requests = 0;
  await page.route(imageProgressSource, route => {
    requests++;
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>'
    });
  });
  return () => requests > 0;
}

/** Снимает только наблюдаемую разметку и колбэки после текущего обновления. */
async function readProgress(page: Page) {
  await page.getByRole('button', { name: 'Read progress render trace' }).dispatchEvent('click');

  return page.locator('#computed-image-progress').evaluate(owner => {
    const mode = owner.getAttribute('data-mode');
    const prefix = mode === 'clamped' ? 'picture' : 'ant-image';
    const root = owner.querySelector(`.${prefix}-progress-wrapper`);
    const content = root?.querySelector(`.${prefix}-progress-content`);
    const editor = content?.querySelector<HTMLInputElement>('[data-progress-editor]');
    const rails = Array.from(content?.querySelectorAll<HTMLElement>(`.${prefix}-progress-rail`) ?? []);

    return {
      mode,
      role: root?.getAttribute('role') ?? null,
      now: root?.getAttribute('aria-valuenow') ?? null,
      label: root?.getAttribute('aria-label') ?? null,
      busy: root?.getAttribute('aria-busy') ?? null,
      live: root?.querySelector('[role="status"]')?.textContent ?? null,
      content: content?.textContent ?? null,
      rails: rails.map(node => ({
        // Маркер локальных стилей Svelte присутствует и у прежней полосы.
        className: Array.from(node.classList).filter(name => !/^s-[\w-]+$/.test(name)).join(' '),
        clone: node.hasAttribute('data-progress-clone'),
        height: node.style.height,
        percent: node.style.getPropertyValue('--progress-percent'),
        marker: node.style.getPropertyValue('--test-rail-marker')
      })),
      draft: editor ? {
        value: editor.value,
        selection: [editor.selectionStart, editor.selectionEnd, editor.selectionDirection],
        focused: document.activeElement === editor
      } : null,
      image: owner.querySelector('img')?.getAttribute('alt') ?? null,
      events: JSON.parse(owner.querySelector('[data-progress-trace]')?.textContent ?? 'null') as unknown
    };
  });
}

/** Проводит одно изображение через округление, смену полосы и возобновление загрузки. */
export async function observeImageProgressRenderer(page: Page, requested: () => boolean) {
  const owner = page.locator('#computed-image-progress');
  const root = owner.locator('.ant-image-progress-wrapper, .picture-progress-wrapper');
  const editor = owner.locator('[data-progress-editor]');
  const control = page.getByRole('combobox', { name: 'Image loading stage' });
  const originalRoot = await root.elementHandle();
  const originalEditor = await editor.elementHandle();
  const frames = [];

  try {
    await editor.fill('Kept draft');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 5, 'backward'));

    for (const mode of imageProgressModes) {
      if (mode !== 'rounded') {
        await control.evaluate((node: HTMLSelectElement, next) => {
          node.value = next;
          node.dispatchEvent(new Event('change', { bubbles: true }));
        }, mode);
        await page.locator(`#computed-image-progress[data-mode="${mode}"]`).waitFor();
      }
      if (mode === 'resumed') {
        await owner.locator('img').waitFor();
        await page.waitForFunction(() => document.querySelector('#computed-image-progress')
          ?.getAttribute('data-loaded') === 'true');
      }

      const view = await readProgress(page);
      const sameRoot = view.now !== null || view.busy !== null
        ? await root.evaluate((node, initial) => node === initial, originalRoot) : null;
      const sameEditor = view.draft
        ? await editor.evaluate((node, initial) => node === initial, originalEditor) : null;
      frames.push({ ...view, sameRoot, sameEditor, requested: requested() });
    }

    return frames;
  }
  finally {
    await originalEditor.dispose();
    await originalRoot.dispose();
  }
}

/** Читает состояние загрузки из SSR без учёта служебных комментариев фреймворка. */
export function readImageProgressRenderMarkup(body: string) {
  return {
    image: body.includes('<img'),
    root: body.includes('ant-image-progress-wrapper'),
    label: body.match(/aria-label="([\d]+%)"/)?.[1] ?? null,
    busy: body.includes('aria-busy="true"'),
    live: body.includes('aria-live="polite"'),
    rail: body.includes('ant-image-progress-rail'),
    indicator: body.includes('ant-image-progress-indicator'),
    text: body.includes('Rendered progress')
  };
}
