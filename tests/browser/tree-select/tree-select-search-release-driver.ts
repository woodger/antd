// Shares the query handoff gestures and visible tree observations with the React capture.
import type { Page } from '@playwright/test';

type Step = 'focus' | 'blur' | 'ArrowDown' | 'ArrowUp' | 'Enter' | 'Escape' | 'disable' | 'enable'
  | 'unfilter' | 'hold' | 'release' | 'close' | 'reopen' | 'clear'
  | `type:${string}` | `key:${string}`;

export interface SearchReleaseCase {
  multiple?: boolean;
  checkable?: boolean;
  initialOpen?: boolean;
  autoClearSearchValue?: boolean;
  initialQuery?: string;
  selected?: string;
  releaseInSearch?: boolean;
  acceptQuery?: boolean;
  acceptOpen?: boolean;
  withPrompt?: boolean;
  textarea?: boolean;
  steps: readonly Step[];
}

const closedMultiple = { multiple: true, initialOpen: false } as const;
const typeWhileClosed = ['type:be', 'reopen', 'Enter'] as const;
const toggleSearch = ['type:be', 'ArrowDown', 'disable', 'enable', 'Enter'] as const;
const closedSingle = { initialOpen: false, withPrompt: true } as const;
const closedTextarea = { ...closedSingle, textarea: true } as const;
const declined = ['focus', 'type:be', 'blur', 'reopen', 'close', 'reopen'] as const;
const takeOver = ['type:be', 'hold', 'release', 'type:al', 'reopen', 'Enter'] as const;
const toggleClosed = ['type:be', 'disable', 'enable', 'reopen', 'Enter'] as const;

export const searchReleaseCases = {
  synchronous: {
    initialQuery: '', releaseInSearch: true,
    steps: ['focus', 'ArrowDown', 'type:be', 'Enter', 'type:ce']
  },
  delayed: {
    multiple: true, initialQuery: '', selected: 'cedar',
    steps: ['focus', 'ArrowDown', 'type:be', 'release', 'Enter']
  },
  clean: {
    multiple: true,
    steps: ['focus', 'type:ce', 'hold', 'ArrowDown', 'release', 'Enter']
  },
  selected: {
    initialQuery: '', selected: 'cedar', releaseInSearch: true,
    steps: ['focus', 'ArrowUp', 'type:be', 'Enter']
  },
  declineOpen: { ...closedMultiple, steps: typeWhileClosed },
  declineCheckable: { checkable: true, initialOpen: false, steps: typeWhileClosed },
  declineThenBlur: { ...closedMultiple, steps: ['type:be', 'blur', 'reopen'] },
  declineControlled: { ...closedMultiple, initialQuery: 'al', steps: typeWhileClosed },
  declineKeep: { ...closedMultiple, autoClearSearchValue: false, steps: typeWhileClosed },
  toggleSingle: { steps: toggleSearch },
  toggleMultiple: { multiple: true, steps: toggleSearch },
  toggleControlled: {
    multiple: true, initialQuery: 'al', steps: ['focus', 'disable', 'enable', 'Enter']
  },
  toggleCheckable: {
    checkable: true, steps: ['type:be', 'ArrowDown', 'disable', 'Enter', 'enable']
  },
  toggleFilter: {
    multiple: true, steps: ['type:be', 'ArrowDown', 'unfilter', 'enable', 'Enter']
  },
  singleDeclined: { ...closedSingle, steps: declined },
  singleDeclinedTextarea: { ...closedTextarea, steps: declined },
  singleKeystrokes: {
    ...closedSingle, steps: ['key:b', 'key:e', 'blur', 'reopen', 'Enter']
  },
  singleSelected: {
    ...closedSingle, selected: 'cedar', steps: ['key:b', 'key:e', 'blur', 'reopen', 'Enter']
  },
  singleTakeover: { ...closedSingle, steps: takeOver },
  singleTakeoverTextarea: { ...closedTextarea, steps: takeOver },
  singleToggle: { ...closedSingle, steps: toggleClosed },
  singleToggleTextarea: { ...closedTextarea, steps: toggleClosed },
  singleClear: { ...closedSingle, steps: ['type:be', 'clear', 'reopen'] },
  singleClearTextarea: { ...closedTextarea, steps: ['type:be', 'clear', 'reopen'] },
  singleControlledTextarea: {
    ...closedTextarea, initialQuery: 'be',
    steps: ['focus', 'type:al', 'reopen', 'Escape', 'close', 'release']
  },
  singleAcceptedTextarea: {
    ...closedTextarea, initialOpen: true, initialQuery: 'be', acceptQuery: true,
    steps: ['focus', 'type:al', 'close', 'reopen']
  },
  singleCloseTextarea: {
    ...closedTextarea, initialOpen: true, initialQuery: 'be', acceptOpen: true,
    steps: ['focus', 'Escape', 'reopen', 'Enter', 'release']
  },
  singleSelectedTextarea: {
    ...closedTextarea, selected: 'cedar', steps: ['type:be', 'blur', 'reopen', 'Enter']
  }
} as const satisfies Record<string, SearchReleaseCase>;

export type SearchReleaseProfile = keyof typeof searchReleaseCases;

export const searchReleaseNodes = [{ value: 'unavailable', title: 'unavailable', disabled: true },
  ...['alpha', 'alpine', 'beta', 'beryl', 'cedar'].map(value => ({ value, title: value }))];

/** Resolves the same initial selection for the browser builds. */
export function initialSelection(profile: SearchReleaseCase) {
  if (profile.selected === undefined) return undefined;
  return profile.multiple ? [profile.selected] : profile.selected;
}

/** Exercises editor keys separately from updates to the query owned by the application. */
export async function actOnSearchRelease(page: Page, step: Step) {
  const editor = page.locator('#tree-release-editor');
  if (step === 'focus') {
    await editor.focus();
  }
  else if (step === 'blur') {
    await editor.blur();
  }
  else if (step === 'clear') {
    await page.locator('.ant-select-clear').click();
  }
  else if (step === 'ArrowDown' || step === 'ArrowUp' || step === 'Enter' || step === 'Escape') {
    await editor.press(step);
  }
  else if (step.startsWith('type:')) {
    await editor.fill(step.slice('type:'.length));
  }
  else if (step.startsWith('key:')) {
    await editor.press(step.slice('key:'.length));
  }
  else {
    await page.locator(`[data-tree-release="${step}"]`).dispatchEvent('click');
  }
}

/** Reads the visible keyboard target and the selection published by Enter. */
export function readSearchRelease(page: Page) {
  const field = page.locator('#tree-release-editor');
  return field.evaluate((editor: HTMLInputElement | HTMLTextAreaElement) => {
    const open = editor.getAttribute('aria-expanded') === 'true';
    const rows = document.querySelectorAll<HTMLElement>('[role="treeitem"]');
    const options = open ? [...rows].map(row => row.textContent?.trim() ?? '') : [];
    const active = open ? document.querySelector('[class*="-treenode-active"]') : null;
    const prompt = document.getElementById('tree-release-prompt');
    const visibility = { visibilityProperty: true, opacityProperty: true };
    const log = document.getElementById('tree-release-events');

    return {
      query: editor.value,
      ...(prompt?.checkVisibility(visibility) && { placeholder: prompt.textContent }),
      ...(document.querySelector('.ant-select-clear') && { clear: true }),
      ...(editor.readOnly && { readOnly: true }),
      open,
      focused: document.activeElement === editor,
      options,
      active: active?.textContent?.trim() ?? null,
      events: JSON.parse(log?.textContent ?? '[]') as unknown[][]
    };
  });
}
