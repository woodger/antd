import type { Page } from '@playwright/test';

/** Finds the spinbutton in the shared React and Svelte release scenarios. */
export function releaseInput(page: Page) {
  return page.getByRole('spinbutton', { name: 'Release number', exact: true });
}

/** Replays a user action or applies an owner update without moving the input focus. */
export async function actOnInputNumberRelease(page: Page, action: string) {
  const [kind, argument] = action.split(':', 2);
  const input = releaseInput(page);

  switch (kind) {
    case 'mount': return;
    case 'fill': return input.fill(argument);
    case 'blur': return page.locator('#number-blur').click();
    case 'press': return input.press(argument);
    case 'step': return page.locator('#input-number-release-fixture .ant-input-number-action-up')
      .click();
    case 'set-zero':
    case 'release': return page.locator('#number-' + kind).dispatchEvent('click');
    default: throw new Error('Unknown InputNumber action ' + action);
  }
}

/** Reads the editor, accessible value, submitted value, and notification order. */
export function readInputNumberRelease(page: Page) {
  return releaseInput(page).evaluate((editor: HTMLInputElement) => {
    const form = document.querySelector<HTMLFormElement>('#input-number-release-fixture');
    if (!form) {
      throw new Error('Missing the InputNumber release form');
    }

    const data = new FormData(form);
    const events = form.querySelector('#number-events')?.textContent;
    return {
      text: editor.value,
      value: editor.getAttribute('aria-valuenow'),
      focused: document.activeElement === editor,
      formValue: data.get('number'),
      events: JSON.parse(events ?? '[]') as unknown[][]
    };
  });
}
