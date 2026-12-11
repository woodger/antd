// Сопоставляет содержимое промежутков и редактирование OTP при обновлениях владельца.
import type { Page } from '@playwright/test';

export const otpSeparatorViewport = { width: 1000, height: 760 };
export const otpSeparatorProvider = {
  classNames: { separator: 'context-gap' },
  styles: {
    separator: {
      paddingInlineEnd: '4px',
      paddingInlineStart: '3px'
    }
  }
};
export const otpSeparatorClasses = { separator: 'local-gap' };
export const otpSeparatorStyles = { separator: { paddingInlineStart: '7px' } };

/** Даёт закончиться обновлениям DOM и восстановлению выделения в ячейке. */
async function settle(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

/** Фиксирует позиции разделителей среди ячеек, их содержимое и стили. */
async function readOtp(page: Page, phase: string) {
  await settle(page);
  return page.locator('#separator-otp').evaluate((root, phase) => {
    const cells = [...root.querySelectorAll<HTMLInputElement>('input[aria-label^="OTP Input "]')];
    const focusedIndex = cells.findIndex(cell => cell === document.activeElement);
    const focused = cells[focusedIndex];
    const separators = [];
    let cellCount = 0;
    for (const child of root.children) {
      if (child.classList.contains('ant-otp-separator')) {
        const style = getComputedStyle(child);
        separators.push({
          after: cellCount - 1,
          text: child.textContent?.trim() ?? '',
          part: child.querySelector('[data-gap-piece]')?.getAttribute('data-gap-piece') ?? null,
          draft: child.querySelector<HTMLInputElement>('[data-gap-draft]')?.value ?? null,
          classes: [...child.classList],
          padding: [style.paddingInlineStart, style.paddingInlineEnd]
        });
      }
      else if (child.querySelector('input[aria-label^="OTP Input "]')) {
        cellCount++;
      }
    }

    return {
      phase,
      cells: cells.map(cell => cell.value),
      focused: focused ? focusedIndex : null,
      selection: focused ? [focused.selectionStart, focused.selectionEnd] : null,
      separators,
      events: JSON.parse(document.getElementById('separator-events')?.textContent ?? '[]') as unknown
    };
  }, phase);
}

/** Проверяет живую смену содержимого, границы length и завершение кода с клавиатуры. */
export async function observeOtpSeparators(page: Page) {
  const initial = await readOtp(page, 'initial');
  const middle = page.getByRole('textbox', { name: 'OTP Input 2', exact: true });
  const draft = page.locator('[data-gap-draft="1"]');
  await draft.fill('Kept draft');
  await middle.focus();

  const original = await page.evaluateHandle(() => {
    const root = document.getElementById('separator-otp');
    const draft = root?.querySelector('[data-gap-draft="1"]');
    return { root, draft, separator: draft?.parentElement,
      cell: root?.querySelector('input[aria-label="OTP Input 2"]') };
  });

  try {
    const frames = [initial, await readOtp(page, 'focused')];
    const identity = [];
    for (const action of ['refresh', 'indexed', 'shorten', 'grow', 'rich', 'omit', 'restore']) {
      await page.locator(`#separator-${action}`).dispatchEvent('click');
      frames.push(await readOtp(page, action));
      identity.push(await original.evaluate(({ root, cell, separator, draft }) => {
        const current = document.getElementById('separator-otp');
        const currentDraft = current?.querySelector('[data-gap-draft="1"]');
        return {
          root: root === current,
          cell: cell === current?.querySelector('input[aria-label="OTP Input 2"]'),
          separator: separator === currentDraft?.parentElement,
          draft: draft === currentDraft
        };
      }));
    }

    const third = page.getByRole('textbox', { name: 'OTP Input 3', exact: true });
    await third.focus();
    await page.keyboard.type('34');
    frames.push(await readOtp(page, 'finish'));
    await page.keyboard.press('ArrowLeft');
    frames.push(await readOtp(page, 'arrow-left'));
    return { frames, identity };
  }
  finally {
    await original.dispose();
  }
}
