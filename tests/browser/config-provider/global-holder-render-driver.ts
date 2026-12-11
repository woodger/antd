// Проигрывает одинаковые операции со статическим Modal в React и Svelte.
import { expect, type Locator, type Page } from '@playwright/test';

export const holderViewport = { width: 1024, height: 700 };
type Trace = (string | number | boolean | null)[][];
const headingSelector = '[class*="-confirm-title"]';

/** Оставляет таймерам очереди и DOM-эффектам два кадра до чтения стабильного результата. */
export function settleHolder(page: Page) {
  return page.evaluate(() => new Promise<void>(done => {
    requestAnimationFrame(() => requestAnimationFrame(() => done()));
  }));
}

/** Считывает собственные данные панели без привязки к реализации портала. */
function readDialog(dialog: Locator) {
  return dialog.evaluate((node, headingSelector) => {
    const title = node.querySelector(headingSelector);
    const container = node.querySelector('[class*="-modal-container"]');
    const primary = node.querySelector('[class*="-btn-primary"]');
    const suffix = '-modal-confirm-title';
    const headingClass = title && [...title.classList].find(token => token.endsWith(suffix));
    return {
      title: title?.textContent?.trim(),
      prefix: headingClass?.slice(0, -suffix.length),
      direction: getComputedStyle(node).direction,
      surface: container && getComputedStyle(container).backgroundColor,
      accent: primary && getComputedStyle(primary).backgroundColor,
      buttons: [...node.querySelectorAll('button')].map(button => ({
        label: button.textContent?.trim(),
        loading: [...button.classList].some(token => token.endsWith('-btn-loading'))
      }))
    };
  }, headingSelector);
}

/** Измеряет реальные открытия, содержимое, действия и вычисления держателя по порядку. */
export async function observeHolderRender(page: Page) {
  const dialog = page.getByRole('dialog');
  const opener = page.locator('#holder-start');
  const output = page.locator('#holder-trace');

  /** Вызывает действие без переноса фокуса из уже открытой панели. */
  async function dispatch(action: string) {
    const previous = await output.textContent();
    await page.locator(`#holder-${action}`).dispatchEvent('click');
    await expect(output).not.toHaveText(previous ?? '');
  }

  /** Читает один видимый диалог после применения отложенного вызова. */
  async function panel(title: string, label?: string) {
    await expect(dialog).toHaveCount(1);
    await expect(dialog.locator(headingSelector)).toHaveText(title);
    if (label) {
      await expect(output).toContainText(JSON.stringify(['visible', label, true]));
    }

    return readDialog(dialog);
  }

  await opener.click();
  const initial = await panel('Coalesced', 'first');
  const firstNode = await dialog.elementHandle();
  const ok = dialog.getByRole('button', { name: 'Scoped OK' });
  await expect(ok).toBeFocused();

  await dispatch('revise');
  await settleHolder(page);
  await dispatch('rename');
  const updated = await panel('Renamed');
  const samePanel = await dialog.evaluate((node, original) => node === original, firstNode);
  await firstNode.dispose();

  await ok.click();
  await expect(ok).toHaveClass(/\blate-btn-loading\b/);
  await page.mouse.move(0, 0);
  const pending = await readDialog(dialog);
  await dispatch('release');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(output).toContainText('["visible","first",false]');

  for (const action of ['omit', 'zero']) {
    await dispatch(action);
    await settleHolder(page);
    await expect(dialog).toHaveCount(0);
  }

  await dispatch('show');
  const restored = await panel('Restored', 'omitted');

  for (const action of ['hide', 'destroy']) {
    await dispatch(action);
    await settleHolder(page);
    await expect(dialog).toHaveCount(0);
  }

  await dispatch('drop');
  const conditional = await panel('Drop on close', 'dropped');

  for (const action of ['drop-close', 'abandon']) {
    await dispatch(action);
    await settleHolder(page);
    await expect(dialog).toHaveCount(0);
  }

  const keyboardOpener = page.locator('#holder-keyboard');
  await keyboardOpener.click();
  const keyboard = await panel('Keyboard', 'keyboard');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(keyboardOpener).toBeFocused();
  await expect(output).toContainText('["visible","keyboard",false]');
  const trace: Trace = JSON.parse(await output.textContent() ?? '[]');

  return { initial, updated, samePanel, pending, restored, conditional, keyboard, trace };
}
