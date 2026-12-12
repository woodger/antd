// Сопоставляет содержимое и жизненный цикл иконки подсказки подписи.
import type { Locator, Page } from '@playwright/test';

export const formTooltipIconViewport = { width: 960, height: 720 };
export const formTooltipIconTheme = { token: { motion: false } };
const triggerSelector = '.ant-form-item-tooltip';

/** Дожидается обновления подписи и переноса открытой подсказки. */
async function settle(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

/** Снимает текст иконки, действительный контейнер подсказки и выделение поля. */
async function readFrame(page: Page, phase: string) {
  await settle(page);
  const visibleTips = await page.getByRole('tooltip').evaluateAll(nodes => nodes.map(node => ({
    text: node.textContent?.trim() ?? '',
    inPortal: Boolean(node.closest('#form-icon-portal')),
    inLabel: Boolean(node.closest('label'))
  })));

  return page.locator('#form-icon-control').evaluate((section, { phase, visibleTips }) => {
    const input = section.querySelector<HTMLInputElement>('#form-icon-editor');
    const icon = section.querySelector<HTMLElement>('.ant-form-item-tooltip');
    return {
      phase,
      icon: icon ? {
        text: icon.textContent?.trim() ?? '',
        parts: [...icon.querySelectorAll('[data-form-hint]')].map(part => part.getAttribute('data-form-hint')),
        glyph: Boolean(icon.querySelector('.anticon-question-circle')),
        tabIndex: icon.tabIndex,
        inLabel: Boolean(icon.closest('label'))
      } : null,
      editor: input ? {
        value: input.value,
        focused: input === document.activeElement,
        selection: [input.selectionStart, input.selectionEnd],
        labelled: section.querySelector('label')?.control === input
      } : null,
      visibleTips
    };
  }, { phase, visibleTips });
}

/** Проверяет, что открытие подсказки отменяет стандартное действие клика по label. */
function activate(icon: Locator) {
  return icon.evaluate(node => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    node.dispatchEvent(event);
    return event.defaultPrevented;
  });
}

/** Проверяет каскад настроек, сохранение фрагмента и удаление открытой подсказки. */
export async function observeFormTooltipIcon(page: Page) {
  const field = page.locator('#form-icon-control');
  const editor = field.locator('#form-icon-editor');
  const icon = field.locator(triggerSelector);
  const shared = icon.locator('[data-form-hint="shared"]');
  const tooltip = page.getByRole('tooltip');

  await page.locator('#form-icon-before').focus();
  await page.keyboard.press('Tab');
  const tabFocusedEditor = await editor.evaluate(node => node === document.activeElement);
  await editor.fill('Held name');
  await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 5));
  const originalEditor = await editor.elementHandle();
  const originalIcon = await icon.elementHandle();

  try {
    const frames = [await readFrame(page, 'provider')];
    const canceled = [await activate(icon)];
    await tooltip.waitFor({ state: 'visible' });
    frames.push(await readFrame(page, 'opened'));

    const update = async (phase: string) => {
      await page.locator(`#form-icon-${phase}`).dispatchEvent('click');
      if (phase === 'hidden') {
        await tooltip.waitFor({ state: 'hidden' });
      }
      frames.push(await readFrame(page, phase));
    };
    await update('form');
    await update('field');

    // Compare the shared icon across the fallback update before releasing its handle.
    async function checkSharedIcon() {
      const originalShared = await shared.elementHandle();
      try {
        await update('fallback');
        return await shared.evaluate((node, first) => node === first, originalShared);
      }
      finally {
        await originalShared.dispose();
      }
    }

    const sameShared = await checkSharedIcon();

    await update('empty');
    await update('standard');
    const sameIcon = await icon.evaluate((node, first) => node === first, originalIcon);
    await update('hidden');
    await update('restore');
    const restoredIcon = await icon.evaluate((node, first) => node === first, originalIcon);
    canceled.push(await activate(icon));
    await tooltip.waitFor({ state: 'visible' });
    frames.push(await readFrame(page, 'reopened'));

    const sameEditor = await editor.evaluate((node, first) => node === first, originalEditor);
    return { frames, canceled, tabFocusedEditor, sameEditor, sameIcon, sameShared, restoredIcon };
  }
  finally {
    await Promise.all([originalEditor.dispose(), originalIcon.dispose()]);
  }
}
