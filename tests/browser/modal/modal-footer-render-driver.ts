// Сопоставляет футер, сохранённый черновик и реальные действия кнопок.
import type { Locator, Page } from '@playwright/test';

export const modalFooterViewport = { width: 1024, height: 768 };
export const modalFooterTheme = { token: { motion: false } };
export const modalFooterProfiles = ['lazy', 'forced', 'contextual', 'static'] as const;
export type ModalFooterProfile = typeof modalFooterProfiles[number];

/** Дожидается обновления скрытой панели и уведомления о завершении перехода. */
async function settle(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
  await page.locator('#read-footer-render').dispatchEvent('click');
}

/** Сохраняет порядок текста и элементов, пропуская пробельные узлы между ними. */
function readFooterContent(footer: Locator) {
  return footer.evaluateAll(([wrapper]) => {
    if (!wrapper) {
      return null;
    }

    const parts: string[] = [];
    let text = '';
    for (const child of wrapper.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        text += child.textContent;
      }
      else if (child instanceof HTMLElement) {
        if (text.trim()) {
          parts.push(text.trim());
        }
        parts.push(child.textContent?.trim() ?? '');
        text = '';
      }
    }
    if (text.trim()) {
      parts.push(text.trim());
    }
    return parts;
  });
}

/** Снимает общий снимок футера, включая скрытый DOM ленивой панели. */
async function readFooter(page: Page, phase: string) {
  await settle(page);
  const content = await readFooterContent(page.locator('#footer-fixture .ant-modal-footer'));

  return page.locator('#footer-fixture').evaluate((owner, { phase, content }) => {
    const footer = owner.querySelector('.ant-modal-footer');
    const editor = owner.querySelector<HTMLInputElement>('#footer-draft');
    const buttons = Array.from(footer?.querySelectorAll('button') ?? []);

    return {
      phase,
      open: owner.getAttribute('data-footer-open') === 'true',
      content,
      buttons: buttons.map(button => [button.textContent?.trim(), button.disabled]),
      draft: editor ? {
        value: editor.value,
        focused: editor === document.activeElement,
        selection: editor.value ? [editor.selectionStart, editor.selectionEnd, editor.selectionDirection] : null
      } : null,
      openerFocused: document.activeElement === owner.querySelector('#open-footer-modal'),
      trace: JSON.parse(owner.querySelector('[data-footer-trace]')?.textContent ?? 'null') as unknown
    };
  }, { phase, content });
}

/** Проверяет кнопки, пустой результат, ленивое закрытие и скрытие футера на время загрузки. */
export async function observeOrdinaryFooter(page: Page) {
  const opener = page.locator('#open-footer-modal');
  const editor = page.locator('#footer-draft');
  const footer = page.locator('.ant-modal-footer');
  const opened = page.locator('#footer-fixture[data-footer-transition="opened"]');
  const closed = page.locator('#footer-fixture[data-footer-transition="closed"]');
  const read = (phase: string) => readFooter(page, phase);
  await opener.focus();
  const cold = await read('cold');
  await opener.click();
  await opened.waitFor({ state: 'attached' });
  await editor.fill('Editor draft');
  await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 6, 'backward'));

  const initial = await editor.elementHandle();
  try {
    const frames = [cold, await read('opened')];
    for (const mode of ['buttons', 'empty', 'zero', 'group']) {
      await page.locator(`#footer-${mode}`).dispatchEvent('click');
      frames.push(await read(mode));
    }

    const sameEditor = await editor.evaluate((node, first) => node === first, initial);
    await footer.getByRole('button', { name: 'Approve', exact: true }).click();
    await editor.waitFor({ state: 'hidden' });
    await closed.waitFor({ state: 'attached' });
    frames.push(await read('closed'));

    await page.locator('#footer-hidden-edit').dispatchEvent('click');
    frames.push(await read('hidden-edit'));
    await page.locator('#footer-loading').dispatchEvent('click');
    frames.push(await read('hidden-loading'));
    await opener.click();
    await opened.waitFor({ state: 'attached' });
    frames.push(await read('open-loading'));
    await page.locator('#footer-loading').dispatchEvent('click');
    await editor.waitFor();
    frames.push(await read('ready'));
    const sameAfterLoading = await editor.evaluate((node, first) => node === first, initial);

    return { frames, sameEditor, sameAfterLoading };
  }
  finally {
    await initial.dispose();
  }
}

/** Снимает группу подтверждения и состояние выполнения действия. */
async function readConfirmation(page: Page, phase: string) {
  await settle(page);
  const content = await readFooterContent(page.locator('.ant-modal-confirm-btns'));

  return page.evaluate(({ phase, content }) => {
    const group = document.querySelector('.ant-modal-confirm-btns');
    const buttons = Array.from(group?.querySelectorAll('button') ?? []);

    return {
      phase,
      content,
      buttons: buttons.map(button => [button.textContent?.trim(), button.classList.contains('ant-btn-loading')]),
      trace: JSON.parse(document.querySelector('[data-footer-trace]')?.textContent ?? 'null') as unknown
    };
  }, { phase, content });
}

/** Проверяет замену футера и единственный запуск Promise через исходную кнопку. */
export async function observeConfirmationFooter(page: Page) {
  const group = page.locator('.ant-modal-confirm-btns');
  const approve = group.locator('#approve-footer-test');
  await page.locator('#open-footer-confirmation').click();
  await group.waitFor({ state: 'attached' });
  const frames = [await readConfirmation(page, 'empty')];
  await page.locator('#enable-footer-buttons').dispatchEvent('click');
  await approve.waitFor();
  frames.push(await readConfirmation(page, 'buttons'));

  await approve.click();
  await group.locator('button.ant-btn-loading').waitFor();
  await approve.dispatchEvent('click');
  frames.push(await readConfirmation(page, 'pending'));
  await page.locator('#resolve-footer-confirmation').dispatchEvent('click');
  await group.waitFor({ state: 'detached' });
  frames.push(await readConfirmation(page, 'closed'));

  return frames;
}
