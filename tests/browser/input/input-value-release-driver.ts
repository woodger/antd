import type { Page } from '@playwright/test';

/** Finds the same named native editor across the four Input variants. */
export function releaseEditor(page: Page) {
  return page.getByLabel('Release editor', { exact: true });
}

/** Replays native edits and applies changes to the owner without moving focus. */
export async function actOnInputRelease(page: Page, action: string) {
  const [kind, text] = action.split(':', 2);
  const editor = releaseEditor(page);

  switch (kind) {
    case 'mount': return;
    case 'fill': return editor.fill(text);
    case 'press': return editor.press(text);
    case 'reset': return editor.evaluate((element: HTMLInputElement) => element.form?.reset());
    default: return page.locator('#input-release-command')
      .evaluate((element: HTMLButtonElement, action) => {
        element.value = action;
        element.click();
      }, action);
  }
}

/** Reads the visible draft, native form state, selection, and callbacks. */
export function readInputRelease(page: Page) {
  return releaseEditor(page).evaluate((editor: HTMLInputElement | HTMLTextAreaElement) => {
    const { form } = editor;
    if (!form) {
      throw new Error('Missing Input release form');
    }

    const data = new FormData(form);
    const ledger = document.getElementById('input-release-events')?.textContent;
    return {
      text: editor.value,
      defaultValue: editor.defaultValue,
      submitted: data.get('editor'),
      focused: editor === document.activeElement,
      selection: [editor.selectionStart, editor.selectionEnd],
      events: JSON.parse(ledger ?? '[]')
    };
  });
}
