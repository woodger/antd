// Reads the same popup and selection boundaries from the React and Svelte builds.
import type { Page } from '@playwright/test';

export const mentionPopupViewport = { width: 960, height: 640 };
export const mentionPopupOptions = [
  { value: 'alice', label: 'Alice' },
  { value: 'beta', label: 'Beta' },
  { value: 'blocked', label: 'Blocked', disabled: true }
] as const;
export const mentionPopupResults = [
  'wrapped', 'summary', 'zero', 'null', 'undefined', 'false', 'true', 'empty-string',
  'empty-array', 'original'
] as const;
const editorSelector = 'textarea[aria-label="Computed mention"]';
const optionSelector = '.ant-mentions-dropdown-menu-item';

/** Waits for the popup's rendering and positioning to settle after an owner update. */
async function paint(page: Page) {
  await page.evaluate(async () => {
    for (let index = 0; index < 3; index++) {
      await new Promise(requestAnimationFrame);
    }
  });
}

/** Samples computed text, the original options, and the editor's state and events. */
function snapshot(page: Page) {
  return page.locator(editorSelector)
    .evaluate((editor: HTMLTextAreaElement, optionSelector) => {
      const popup = document.querySelector('.ant-mentions-dropdown');
      const visible = popup?.checkVisibility() ?? false;
      const options = visible ? [...popup?.querySelectorAll(optionSelector) ?? []] : [];
      return {
        content: visible ? popup?.textContent?.trim() ?? '' : null,
        options: options.map(option => option.textContent),
        heading: visible ? popup?.querySelector('strong')?.textContent ?? null : null,
        value: editor.value,
        selection: [editor.selectionStart, editor.selectionEnd],
        focused: editor === document.activeElement,
        events: JSON.parse(document.querySelector('#mention-computed-events')?.textContent ?? '[]')
      };
    }, optionSelector);
}

/** Changes the owner without taking focus from the mention editor. */
export async function setMentionPopupResult(page: Page, result: typeof mentionPopupResults[number]) {
  await page.getByLabel('Mention result', { exact: true })
    .evaluate((control: HTMLSelectElement, result) => {
      control.value = result;
      control.dispatchEvent(new Event('change', { bubbles: true }));
    }, result);
  await paint(page);
}

/** Exercises filtered data, nonvisual results, and both selection paths. */
export async function observeComputedMentionsPopup(page: Page) {
  const editor = page.locator(editorSelector);
  const popup = page.locator('.ant-mentions-dropdown');
  await editor.pressSequentially('@');
  await popup.waitFor({ state: 'visible' });
  await paint(page);
  const opened = await snapshot(page);

  const menu = await popup.locator('.ant-mentions-dropdown-menu').elementHandle();
  await editor.pressSequentially('b');
  await paint(page);
  const filtered = await snapshot(page);
  const sameMenu = await popup.locator('.ant-mentions-dropdown-menu')
    .evaluate((node, original) => node === original, menu);
  await menu?.dispose();

  const results = [];
  for (const result of mentionPopupResults.slice(1)) {
    await setMentionPopupResult(page, result);
    results.push({ result, view: await snapshot(page) });
  }

  await editor.press('Enter');
  await popup.waitFor({ state: 'hidden' });
  await paint(page);
  const keyboard = await snapshot(page);

  await editor.fill('');
  await setMentionPopupResult(page, 'wrapped');
  await editor.pressSequentially('@');
  await popup.locator(optionSelector).filter({ hasText: /^Alice$/ }).click();
  await popup.waitFor({ state: 'hidden' });
  await paint(page);
  const pointer = await snapshot(page);

  return { opened, filtered, sameMenu, results, keyboard, pointer };
}
