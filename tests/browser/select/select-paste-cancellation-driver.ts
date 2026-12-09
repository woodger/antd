import type { Page } from '@playwright/test';

export const selectPasteComponents = ['select', 'cascader', 'tree-select'] as const;

/** Observes a trusted paste and the next edit after cancellation. */
export async function observeSelectPaste(page: Page, cancel: boolean) {
  const editor = page.getByRole('combobox', { name: 'Clipboard query', exact: true });

  /** Reads settled editor state and the public clipboard and search events. */
  async function state() {
    await page.evaluate(() => new Promise(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    }));
    return editor.evaluate((node: HTMLInputElement) => {
      const log = document.getElementById('select-paste-events');
      return {
        value: node.value,
        focused: document.activeElement === node,
        events: JSON.parse(log?.textContent ?? 'null') as string[][]
      };
    });
  }

  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: new URL(page.url()).origin
  });
  await editor.focus();
  await page.evaluate(() => navigator.clipboard.writeText('alpha\r\nbeta\n'));
  await page.keyboard.press('Control+V');
  const firstEvent = cancel ? 'paste' : 'search';
  await page.waitForFunction(name => document.getElementById('select-paste-events')
    ?.textContent?.includes(`"${name}"`), firstEvent);
  const pasted = await state();

  if (!cancel) {
    return { pasted, after: null };
  }

  await page.keyboard.insertText('alpha beta');
  const after = await state();
  return { pasted, after };
}
