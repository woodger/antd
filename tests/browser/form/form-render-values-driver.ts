// Сравнивает результат рендереров, операции модели и сохранность редактора.
import type { Page } from '@playwright/test';

export const formRenderProfiles = ['form', 'item', 'list', 'mark'] as const;
export type FormRenderProfile = typeof formRenderProfiles[number];
export const formRenderViewport = { width: 1000, height: 760 };
export const formRenderTheme = { token: { motion: false } };

/** Дожидается обновления модели и дочернего DOM после операции владельца. */
async function settle(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

/** Вызывает действие владельца с сохранением текущего фокуса. */
function act(page: Page, action: string) {
  return page.locator(`#render-${action}`).dispatchEvent('click');
}

/** Снимает вывод и живые значения независимо от HTML-оболочек формы. */
async function readContent(page: Page, phase: string) {
  await settle(page);

  return page.locator('#render-content').evaluate((node, phase) => {
    const editor = node.querySelector<HTMLInputElement>('#render-editor');
    const draft = node.querySelector<HTMLInputElement>('#render-draft');
    const focused = draft === document.activeElement;

    return {
      phase,
      text: node.textContent?.trim() ?? '',
      editor: editor?.value ?? null,
      draft: draft ? {
        value: draft.value,
        focused,
        selection: focused ? [draft.selectionStart, draft.selectionEnd] : null
      } : null
    };
  }, phase);
}

/** Проверяет сохранение черновика при записи и очистку поддерева при пустом результате. */
export async function observeFormRenderer(page: Page) {
  const initial = await readContent(page, 'initial');
  await page.locator('#render-editor').fill('User edit');
  const edited = await readContent(page, 'edit');
  const draft = page.locator('#render-draft');
  await draft.fill('Local draft');
  await draft.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 5));
  const original = await draft.elementHandle();

  try {
    await act(page, 'write');
    const written = await readContent(page, 'write');
    const sameDraft = await draft.evaluate((node, previous) => node === previous, original);
    await act(page, 'empty');
    const empty = await readContent(page, 'empty');
    await act(page, 'restore');
    const restored = await readContent(page, 'restore');
    return { frames: [initial, edited, written, empty, restored], sameDraft };
  }
  finally {
    await original.dispose();
  }
}

/** Проверяет отклонённое обновление, принятую запись и границу полного сброса. */
export async function observeFormItemRenderer(page: Page) {
  const frames = [await readContent(page, 'initial')];
  await page.locator('#render-editor').fill('Sibling edit');
  frames.push(await readContent(page, 'rejected'));
  const draft = page.locator('#render-draft');
  await draft.fill('Local draft');
  await draft.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 5));
  const original = await draft.elementHandle();

  try {
    for (const phase of ['accept', 'sibling', 'reset-one']) {
      await act(page, phase);
      frames.push(await readContent(page, phase));
    }
    const sameDraft = await draft.evaluate((node, previous) => node === previous, original);
    // Обе реализации сбрасывают поддерево. Восстановление фокуса у Svelte проверяется отдельно.
    await page.locator('#render-reset-all').click();
    frames.push(await readContent(page, 'reset-all'));
    const sameAfterReset = await draft.evaluate((node, previous) => node === previous, original);
    return { frames, sameDraft, sameAfterReset };
  }
  finally {
    await original.dispose();
  }
}

/** Читает значения и метаданные после редактирования и операций списка. */
export async function observeFormListRenderer(page: Page) {
  const frames = [await readContent(page, 'initial')];
  await page.locator('#render-editor').fill('Edited row');
  frames.push(await readContent(page, 'edit'));
  for (const phase of ['add', 'move', 'remove', 'messages']) {
    await act(page, phase);
    frames.push(await readContent(page, phase));
  }
  return frames;
}

/** Снимок подписей с текущим классом маркера, заголовком и кнопкой подсказки. */
async function readLabels(page: Page, phase: string) {
  await settle(page);

  return page.locator('#render-content').evaluate((node, phase) => {
    const input = node.querySelector<HTMLInputElement>('#render-editor');
    const labels = [...node.querySelectorAll('label')].map(label => {
      // Нативная подсказка хранит скрытое содержимое рядом с кнопкой до открытия портала.
      const caption = label.cloneNode(true) as HTMLLabelElement;
      caption.querySelectorAll('[role="tooltip"]').forEach(popup => popup.remove());
      return {
        title: label.title,
        text: caption.textContent?.trim() ?? '',
        required: label.classList.contains('ant-form-item-required'),
        custom: label.classList.contains('ant-form-item-required-mark-optional'),
        tooltip: Boolean(label.querySelector('.ant-form-item-tooltip'))
      };
    });

    return {
      phase,
      labels,
      value: input?.value,
      focused: input === document.activeElement,
      selection: input && [input.selectionStart, input.selectionEnd]
    };
  }, phase);
}

/** Проверяет приоритет локальной подписи, пустые результаты и доступную подсказку. */
export async function observeFormMarkRenderer(page: Page) {
  const input = page.locator('#render-editor');
  await input.fill('Local draft');
  await input.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 5));
  const original = await input.elementHandle();

  try {
    const frames = [await readLabels(page, 'provider')];
    for (const phase of ['zero', 'empty', 'restore']) {
      await act(page, phase);
      frames.push(await readLabels(page, phase));
    }
    const sameEditor = await input.evaluate((node, previous) => node === previous, original);
    await page.locator('.ant-form-item-tooltip').hover();
    const tooltip = page.getByRole('tooltip', { name: 'Field explanation' });
    await tooltip.waitFor();
    const visibleText = await tooltip.textContent();
    return { frames, sameEditor, tooltip: visibleText?.trim() };
  }
  finally {
    await original.dispose();
  }
}
