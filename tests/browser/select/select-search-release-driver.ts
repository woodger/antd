// Shares the editor gestures and observations between the React capture and Svelte tests.
import type { Page } from '@playwright/test';

export const searchReleaseOptions = ['alpha', 'alpine', 'beta', 'beryl', 'cedar']
  .map(value => ({ value, label: value }));

type Step = 'focus' | 'blur' | 'refocus' | 'arrow' | 'escape' | 'release' | 'close' | 'reopen'
  | `hold:${string}` | `type:${string}`;

export interface SearchReleaseSettings {
  steps: readonly Step[];
  initialOpen?: boolean;
  withPlaceholder?: boolean;
  mode?: 'multiple' | 'tags';
  inherited?: boolean;
  initialQuery?: string;
  autoClearSearchValue?: boolean;
  acceptOpenChange?: boolean;
}

const escapeAndReopen = ['type:be', 'escape', 'reopen'] as const;
const blurAndReopen = ['type:be', 'blur', 'reopen'] as const;
const acceptMultiple = { mode: 'multiple', acceptOpenChange: true } as const;
const closedMultiple = { mode: 'multiple', initialOpen: false } as const;
const typeWhileClosed = ['type:be', 'reopen'] as const;

export const searchReleaseProfiles = {
  single: {
    autoClearSearchValue: false,
    steps: [
      'focus', 'type:ce', 'hold:', 'arrow', 'release',
      'hold:al', 'type:be', 'release', 'type:ce', 'hold:', 'type:be', 'release', 'type:al'
    ]
  },
  multiple: {
    mode: 'multiple', autoClearSearchValue: false,
    steps: ['focus', 'type:be', 'hold:al', 'release', 'type:ce']
  },
  tags: {
    mode: 'tags', inherited: true, initialQuery: 'al', autoClearSearchValue: false,
    steps: ['focus', 'type:be', 'close', 'release', 'reopen', 'type:ce']
  },
  synchronous: {
    initialQuery: '', autoClearSearchValue: false, steps: ['focus', 'arrow', 'type:be', 'type:ce']
  },
  rejectSingle: { steps: ['type:be', 'arrow', 'escape', 'blur', 'focus', 'type:al'] },
  rejectProvider: {
    inherited: true,
    steps: ['type:be', 'escape', 'blur', 'focus', 'hold:al', 'escape', 'release']
  },
  rejectMultiple: { mode: 'multiple', steps: ['type:be', 'escape', 'blur'] },
  rejectTags: { mode: 'tags', steps: ['type:be', 'escape', 'type:al'] },
  acceptSingle: { acceptOpenChange: true, steps: escapeAndReopen },
  acceptBlur: { acceptOpenChange: true, steps: blurAndReopen },
  acceptMultiple: { ...acceptMultiple, steps: blurAndReopen },
  rejectCustomMultiple: { mode: 'multiple', inherited: true, steps: ['type:be', 'blur'] },
  refocusSingle: { steps: ['type:be', 'refocus', 'type:al'] },
  escapeMultiple: { ...acceptMultiple, steps: escapeAndReopen },
  escapeCustomMultiple: { ...acceptMultiple, inherited: true, steps: escapeAndReopen },
  escapeKeepMultiple: { ...acceptMultiple, autoClearSearchValue: false, steps: escapeAndReopen },
  escapeControlledMultiple: { ...acceptMultiple, steps: ['focus', 'hold:al', 'escape', 'reopen'] },
  escapeTags: { mode: 'tags', acceptOpenChange: true, steps: escapeAndReopen },
  declineOpen: { ...closedMultiple, steps: typeWhileClosed },
  declineAfterClose: { mode: 'multiple', steps: ['type:be', 'close', 'type:al', 'reopen'] },
  declineThenBlur: { ...closedMultiple, steps: ['type:be', 'blur', 'reopen'] },
  declineCustom: { ...closedMultiple, inherited: true, steps: typeWhileClosed },
  declineControlled: { ...closedMultiple, initialQuery: 'al', steps: typeWhileClosed },
  declineKeep: { ...closedMultiple, autoClearSearchValue: false, steps: typeWhileClosed },
  declineTags: { mode: 'tags', initialOpen: false, steps: typeWhileClosed },
  escapePlaceholder: {
    ...acceptMultiple, withPlaceholder: true, steps: ['focus', ...escapeAndReopen]
  },
  declinePlaceholder: { ...closedMultiple, withPlaceholder: true, steps: typeWhileClosed }
} as const satisfies Record<string, SearchReleaseSettings>;

export type SearchReleaseProfile = keyof typeof searchReleaseProfiles;

/** Separates user edits from owner updates that leave the editor focused. */
export async function actOnSearchRelease(page: Page, step: Step) {
  const editor = page.locator('#search-release-editor');
  if (step === 'focus') {
    await editor.focus();
  }
  else if (step === 'blur') {
    await editor.blur();
  }
  else if (step === 'refocus') {
    await editor.evaluate((node: HTMLElement) => {
      node.blur();
      node.focus();
    });
  }
  else if (step === 'escape') {
    await editor.press('Escape');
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
    const prompt = document.querySelector('.ant-select-placeholder strong');
    const log = document.getElementById('search-release-events');

    return {
      query: editor.value,
      open,
      focused: document.activeElement === editor,
      options: rows.map(row => row.textContent?.trim() ?? ''),
      active: active?.textContent?.trim() ?? null,
      selected: [...selection].map(item => item.getAttribute('title')),
      ...(prompt?.checkVisibility({ visibilityProperty: true }) && { placeholder: prompt.textContent }),
      events: JSON.parse(log?.textContent ?? '[]') as unknown[][]
    };
  });
}
