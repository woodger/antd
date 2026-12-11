// Observes the suggestion query independently of the string displayed in a controlled editor.
import type { Page } from '@playwright/test';

const values = ['alpha', 'alpine', 'beta', 'beryl', 'cedar'];
export const controlledQueryOptions = values.map(value => ({ value, label: value }));
export const replacementQueryOptions = ['alpine-next', 'papaya', 'pearl', 'cedar']
  .map(value => ({ value, label: value }));

type Step = 'focus' | 'reopen' | 'escape' | 'arrow' | 'replace' | 'accept'
  | 'provider-al' | 'release' | 'clear' | 'choose-beta' | `type:${string}`;

export const controlledQueryProfiles = {
  default: ['focus', 'type:be', 'type:beta', 'escape', 'reopen', 'choose-beta', 'reopen', 'accept'],
  replace: ['focus', 'type:be', 'replace', 'type:pa', 'accept'],
  child: ['focus', 'type:be', 'type:beta', 'type:', 'accept'],
  transform: ['focus', 'type:be'],
  provider: ['focus', 'arrow', 'provider-al', 'type:beta', 'release', 'type:be', 'accept'],
  clear: ['focus', 'type:be', 'clear', 'reopen', 'accept'],
  hidden: ['focus', 'type:be']
} as const satisfies Record<string, readonly Step[]>;
export type ControlledQueryProfile = keyof typeof controlledQueryProfiles;

/** Uses editor gestures and separate owner updates on the same mounted field. */
export async function actOnControlledQuery(page: Page, step: Step) {
  const editor = page.locator('#controlled-query-editor');
  switch (step) {
    case 'focus':
      await editor.focus();
      return;
    case 'reopen':
      await editor.click();
      return;
    case 'escape':
      await editor.press('Escape');
      return;
    case 'arrow':
      await editor.press('ArrowDown');
      return;
    case 'clear':
      await page.getByRole('button', { name: 'Clear query', exact: true }).click();
      return;
    case 'choose-beta':
      await page.getByRole('option', { name: 'beta', exact: true }).click();
      return;
  }

  if (step.startsWith('type:')) {
    await editor.fill(step.slice('type:'.length));
  }
  else {
    await page.locator(`[data-query-command="${step}"]`).dispatchEvent('click');
  }
}

/** Reads the live suggestions, active option, selection semantics, and callback order. */
export function readControlledQuery(page: Page) {
  return page.locator('#controlled-query-editor').evaluate((
    editor: HTMLInputElement | HTMLTextAreaElement
  ) => {
    const open = editor.getAttribute('aria-expanded') === 'true';
    const popup = [...document.querySelectorAll('.ant-select-dropdown')].find(element =>
      element.checkVisibility() && !element.classList.contains('ant-select-dropdown-hidden'));
    const rows = open && popup ? [...popup.querySelectorAll('[role="option"]')] : [];
    const active = rows.find(row => row.classList.contains('ant-select-item-option-active'));
    const selected = rows.filter(row => row.getAttribute('aria-selected') === 'true');
    const log = document.getElementById('controlled-query-events');

    return {
      value: editor.value,
      focused: editor === document.activeElement,
      open,
      options: rows.map(row => row.textContent?.trim() ?? ''),
      active: active?.textContent?.trim() ?? null,
      selected: selected.map(row => row.textContent?.trim() ?? ''),
      events: JSON.parse(log?.textContent ?? '[]') as unknown[][]
    };
  });
}
