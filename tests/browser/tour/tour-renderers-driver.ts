import type { Page } from '@playwright/test';

export const tourRendererViewport = { width: 960, height: 680 };
export const tourRendererModes = ['Original', 'Zero', 'Bigint', 'Empty'] as const;
export const tourRendererTitles = ['Introduction', 'Practice', 'Authored step', 'Complete'] as const;

/** Reads the public panel sections, authored action, editor state, and owner notifications. */
function readFrame(page: Page, step: string) {
  return page.evaluate(step => {
    const popup = document.querySelector('.renderer-tour.ant-tour');
    const indicators = popup?.querySelector('.ant-tour-indicators');
    const actions = popup?.querySelector('.ant-tour-actions');
    const editor = actions?.querySelector<HTMLInputElement>('[data-tour-renderer-draft]');
    const customButton = popup?.querySelector('[data-tour-step-action]');
    const directText = Array.from(popup?.childNodes ?? [])
      .filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent).join('').trim();
    const next = popup?.querySelector('.ant-tour-next-btn');

    return {
      step, open: Boolean(popup), directText,
      title: popup?.querySelector('.ant-tour-title')?.textContent ?? null,
      indicators: indicators?.textContent?.trim() ?? null,
      defaultDots: indicators?.querySelectorAll('.ant-tour-indicator').length ?? 0,
      fallbackDots: popup?.querySelectorAll('.ant-tour-sliders span').length ?? 0,
      actions: actions?.textContent?.trim() ?? null,
      buttons: Array.from(popup?.querySelectorAll('button:not(.ant-tour-close)') ?? [],
        node => node.textContent?.trim()),
      primaryNext: next?.classList.contains('ant-btn-primary') ?? false,
      editor: editor ? { value: editor.value, focused: document.activeElement === editor,
        selection: [editor.selectionStart, editor.selectionEnd] } : null,
      customButton: customButton ? { className: customButton.className,
        outlineOffset: getComputedStyle(customButton).outlineOffset } : null,
      events: JSON.parse(document.querySelector('#tour-renderer-events')?.textContent ?? '[]'),
      arguments: JSON.parse(document.querySelector('#tour-renderer-arguments')?.textContent ?? 'null')
    };
  }, step);
}

/** Follows the original actions, a producer step, and the rc-tour fallback with the same inputs. */
export async function observeTourRenderers(page: Page) {
  const popup = page.locator('.renderer-tour.ant-tour');
  const editor = popup.locator('[data-tour-renderer-draft]');
  const next = popup.locator('.ant-tour-next-btn');
  const owner = page.locator('#tour-renderer-owner');

  /** Changes the owner setting without moving focus away from an input inside the portal. */
  function control(label: string) {
    return owner.getByRole('button', { name: label, exact: true }).dispatchEvent('click');
  }

  await editor.fill('Draft through next');
  await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 8));
  const frames = [await readFrame(page, 'original')];

  await next.dispatchEvent('click', { ctrlKey: true });
  await popup.getByText(tourRendererTitles[1], { exact: true }).waitFor();
  frames.push(await readFrame(page, 'original next'));

  await control('Zero');
  frames.push(await readFrame(page, 'zero slots'));

  await control('Bigint');
  frames.push(await readFrame(page, 'bigint indicator'));

  await control('Empty');
  frames.push(await readFrame(page, 'empty slots'));

  await control('Original');
  await next.click();
  await popup.locator('[data-tour-step-action]').waitFor();
  frames.push(await readFrame(page, 'authored panel'));

  await control('Zero');
  frames.push(await readFrame(page, 'zero panel'));

  await control('Empty');
  frames.push(await readFrame(page, 'empty panel'));

  await control('Original');
  await popup.locator('[data-tour-step-action]').click();
  await popup.getByText(tourRendererTitles[3], { exact: true }).waitFor();
  frames.push(await readFrame(page, 'fallback panel'));

  await popup.locator('.ant-tour-finish-btn').click();
  await popup.waitFor({ state: 'detached' });
  frames.push(await readFrame(page, 'fallback finish'));

  await control('Open single step');
  await popup.getByText('Single guide', { exact: true }).waitFor();
  await control('Read render arguments');
  frames.push(await readFrame(page, 'single step'));

  await next.click();
  await popup.waitFor({ state: 'detached' });
  frames.push(await readFrame(page, 'original finish'));

  return frames;
}
