// Shares the editor gestures and observations between the React capture and Svelte tests.
import type { Page } from '@playwright/test';

export const searchReleaseOptions = ['alpha', 'alpine', 'beta', 'beryl', 'cedar']
  .map(value => ({ value, label: value }));

type Step = 'focus' | 'arrow' | 'release' | 'close' | 'reopen' | `hold:${string}` | `type:${string}`;

export const searchReleaseProfiles = {
  single: [
    'focus', 'type:ce', 'hold:', 'arrow', 'release',
    'hold:al', 'type:be', 'release', 'type:ce', 'hold:', 'type:be', 'release', 'type:al'
  ],
  multiple: ['focus', 'type:be', 'hold:al', 'release', 'type:ce'],
  tags: ['focus', 'type:be', 'close', 'release', 'reopen', 'type:ce'],
  synchronous: ['focus', 'arrow', 'type:be', 'type:ce']
} as const satisfies Record<string, readonly Step[]>;

export type SearchReleaseProfile = keyof typeof searchReleaseProfiles;

/** Controls the initial query for the provider and synchronous handoff profiles. */
export function initialSearch(profile: SearchReleaseProfile) {
  if (profile === 'tags') return 'al';
  if (profile === 'synchronous') return '';
  return undefined;
}

/** Separates user edits from owner updates that leave the editor focused. */
export async function actOnSearchRelease(page: Page, step: Step) {
  const editor = page.locator('#search-release-editor');
  if (step === 'focus') {
    await editor.focus();
  }
  else if (step === 'arrow') {
    await editor.press('ArrowDown');
  }
  else if (step.startsWith('type:')) {
    await editor.fill(step.slice('type:'.length));
  }
  else {
    await page.locator(`[data-search-command="${step}"]`).dispatchEvent('click');
  }
}

/** Reads the editor, visible candidates, selected labels, and public events. */
export function readSearchRelease(page: Page) {
  return page.locator('#search-release-editor').evaluate((
    editor: HTMLInputElement | HTMLTextAreaElement
  ) => {
    const open = editor.getAttribute('aria-expanded') === 'true';
    const popup = document.querySelector('.ant-select-dropdown:not(.ant-select-dropdown-hidden)');
    const rows = open && popup ? [...popup.querySelectorAll('[role="option"]')] : [];
    const active = rows.find(row => row.classList.contains('ant-select-item-option-active'));
    const selection = document.querySelectorAll('.ant-select-selection-item[title]');
    const log = document.getElementById('search-release-events');

    return {
      query: editor.value,
      open,
      focused: document.activeElement === editor,
      options: rows.map(row => row.textContent?.trim() ?? ''),
      active: active?.textContent?.trim() ?? null,
      selected: [...selection].map(item => item.getAttribute('title')),
      events: JSON.parse(log?.textContent ?? '[]') as unknown[][]
    };
  });
}
