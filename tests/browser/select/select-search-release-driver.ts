// Shares the editor gestures and observations between the React capture and Svelte tests.
import type { Page } from '@playwright/test';

export const searchReleaseOptions = ['alpha', 'alpine', 'beta', 'beryl', 'cedar']
  .map(value => ({ value, label: value }));

export const styledSearchReleaseOptions = searchReleaseOptions.map(option => ({
  ...option, className: 'search-release-label'
}));

type Step = 'focus' | 'blur' | 'refocus' | 'arrow' | 'escape' | 'release' | 'close' | 'reopen'
  | 'disable' | 'enable' | 'unfilter' | 'enter' | 'clickBeryl' | 'clickEditor'
  | `hold:${string}` | `type:${string}` | `key:${string}`;

export interface SearchReleaseSettings {
  steps: readonly Step[];
  initialOpen?: boolean;
  defaultOpen?: boolean;
  withPlaceholder?: boolean;
  mode?: 'multiple' | 'tags';
  inherited?: boolean;
  initialQuery?: string;
  selected?: string;
  hideEmpty?: boolean;
  autoClearSearchValue?: boolean;
  acceptOpenChange?: boolean;
}

const escapeAndReopen = ['type:be', 'escape', 'reopen'] as const;
const blurAndReopen = ['type:be', 'blur', 'reopen'] as const;
const acceptMultiple = { mode: 'multiple', acceptOpenChange: true } as const;
const closedMultiple = { mode: 'multiple', initialOpen: false } as const;
const typeWhileClosed = ['type:be', 'reopen'] as const;
const toggleSearch = ['type:be', 'disable', 'enable', 'enter'] as const;
const confirmAndReopen = ['type:be', 'arrow', 'enter', 'reopen'] as const;
const closedSingle = { initialOpen: false, withPlaceholder: true } as const;
const closedTextarea = { ...closedSingle, inherited: true } as const;
const typeAndReopen = ['key:b', 'key:e', 'blur', 'reopen', 'arrow', 'enter'] as const;
const toggleClosed = ['type:be', 'disable', 'enable', 'reopen', 'enter'] as const;
const takeOver = ['type:be', 'hold:', 'release', 'type:al', 'reopen', 'enter'] as const;
const retryOpen = ['type:be', 'arrow', 'enter', 'reopen', 'enter'] as const;
const hiddenResults = ['type:z', 'key:z', 'type:be', 'enter'] as const;
const controlledResults = ['focus', 'hold:zz', 'type:be', 'release', 'type:be', 'enter'] as const;
const acceptEnter = ['focus', 'enter', 'type:be', 'arrow', 'escape'] as const;
const editSpace = ['type:be', 'key:Space', 'key:Backspace', 'clickEditor', 'reopen'] as const;
const tabAndReopen = ['type:be', 'key:Tab', 'reopen', 'enter'] as const;
const hiddenPopup = { defaultOpen: true, hideEmpty: true, withPlaceholder: true } as const;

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
  declinePlaceholder: { ...closedMultiple, withPlaceholder: true, steps: typeWhileClosed },
  toggleSingle: { withPlaceholder: true, steps: toggleSearch },
  toggleCustom: { withPlaceholder: true, inherited: true, steps: toggleSearch },
  toggleMultiple: { mode: 'multiple', withPlaceholder: true, steps: toggleSearch },
  toggleProvider: { mode: 'multiple', inherited: true, steps: toggleSearch },
  toggleTags: { mode: 'tags', steps: toggleSearch },
  toggleControlled: {
    mode: 'multiple', initialQuery: 'al', steps: ['focus', 'disable', 'enable', 'enter']
  },
  toggleSelection: { mode: 'multiple', steps: ['type:be', 'arrow', 'disable', 'enter', 'enable'] },
  toggleFilter: { mode: 'multiple', steps: ['type:be', 'arrow', 'unfilter', 'enable', 'enter'] },
  confirmAccepted: { acceptOpenChange: true, steps: confirmAndReopen },
  confirmCustomAccepted: { inherited: true, acceptOpenChange: true, steps: confirmAndReopen },
  confirmDefault: { defaultOpen: true, steps: ['type:be', 'arrow', 'enter'] },
  confirmRefused: { steps: ['type:be', 'arrow', 'enter', 'enter'] },
  confirmMouse: { steps: ['type:be', 'clickBeryl'] },
  confirmUnfiltered: { steps: ['type:be', 'unfilter', 'arrow', 'enter'] },
  confirmControlled: { steps: ['focus', 'hold:al', 'arrow', 'enter'] },
  singleDeclined: { ...closedSingle, steps: typeAndReopen },
  singleDeclinedTextarea: { ...closedTextarea, steps: typeAndReopen },
  singleSelected: { ...closedSingle, selected: 'beta', steps: typeAndReopen },
  singleSelectedTextarea: { ...closedTextarea, selected: 'beta', steps: typeAndReopen },
  singleToggle: { ...closedSingle, steps: toggleClosed },
  singleToggleTextarea: { ...closedTextarea, steps: toggleClosed },
  singleTakeover: { ...closedSingle, steps: takeOver },
  singleTakeoverTextarea: { ...closedTextarea, steps: takeOver },
  singleRetry: { ...closedSingle, steps: retryOpen },
  singleRetryTextarea: { ...closedTextarea, steps: retryOpen },
  singleHidden: { hideEmpty: true, selected: 'cedar', steps: hiddenResults },
  singleHiddenTextarea: { hideEmpty: true, inherited: true, selected: 'cedar', steps: hiddenResults },
  singleHiddenControlled: { hideEmpty: true, selected: 'cedar', steps: controlledResults },
  singleHiddenControlledTextarea: {
    hideEmpty: true, inherited: true, selected: 'cedar', steps: controlledResults
  },
  singleAccept: { ...closedSingle, acceptOpenChange: true, steps: acceptEnter },
  singleAcceptTextarea: { ...closedTextarea, acceptOpenChange: true, steps: acceptEnter },
  singleSpace: { ...closedSingle, steps: editSpace },
  singleSpaceTextarea: { ...closedTextarea, steps: editSpace },
  singleSameLabel: {
    ...closedSingle, selected: 'beta', steps: ['type:beta', 'key:x', 'key:Backspace', 'reopen']
  },
  singleTab: { ...closedSingle, steps: tabAndReopen },
  singleTabTextarea: { ...closedTextarea, steps: tabAndReopen },
  singleHiddenBlur: { ...hiddenPopup, steps: ['type:z', 'blur', 'focus', 'type:be'] },
  singleHiddenTab: { ...hiddenPopup, steps: ['type:z', 'key:Tab', 'focus', 'type:be'] }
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
  else if (step === 'enter') {
    await editor.press('Enter');
  }
  else if (step === 'clickBeryl') {
    await page.getByRole('option', { name: 'beryl', exact: true }).click();
  }
  else if (step === 'clickEditor') {
    await editor.click();
  }
  else if (step.startsWith('type:')) {
    await editor.fill(step.slice('type:'.length));
  }
  else if (step.startsWith('key:')) {
    await editor.press(step.slice('key:'.length));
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
    const label = document.querySelector('.ant-select-content .search-release-label');
    const visibility = { visibilityProperty: true, opacityProperty: true };
    const log = document.getElementById('search-release-events');

    return {
      query: editor.value,
      ...(editor.readOnly && { readOnly: true }),
      open,
      focused: document.activeElement === editor,
      options: rows.map(row => row.textContent?.trim() ?? ''),
      active: active?.textContent?.trim() ?? null,
      selected: [...selection].map(item => item.getAttribute('title')),
      ...(label?.checkVisibility(visibility) && { label: label.textContent }),
      ...(prompt?.checkVisibility({ visibilityProperty: true }) && { placeholder: prompt.textContent }),
      events: JSON.parse(log?.textContent ?? '[]') as unknown[][]
    };
  });
}
