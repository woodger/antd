// Exercises empty data and unmatched queries with the same owner across the Select family.
import type { Page } from '@playwright/test';
import { drainSelectSurface } from './select-surface-driver.ts';

export const choiceFamilies = ['Cascader', 'TreeSelect', 'Select'] as const;
export type ChoiceFamily = typeof choiceFamilies[number];
export const choiceData = [
  { value: 0, label: 'Alpha', title: 'Alpha' },
  { value: 'beta', label: 'Beta', title: 'Beta' },
  { value: 'beryl', label: 'Beryl', title: 'Beryl' }
];

type Step = 'focus' | 'blur' | 'click' | 'Tab' | 'Escape' | 'ArrowDown' | 'Enter'
  | 'load' | 'empty' | 'message' | 'hide' | 'hold' | 'release' | `type:${string}`;

export interface EmptyOptionsCase {
  steps: readonly Step[];
  empty?: boolean;
  open?: boolean;
  initiallyClosed?: boolean;
  fallback?: false | '';
  multiple?: boolean;
  autoClearSearchValue?: boolean;
  customInput?: boolean;
}

const replaceData = ['focus', 'load', 'empty', 'message', 'hide', 'load'] as const;
const loadResults = ['click', 'type:be', 'load', 'empty', 'load', 'Escape'] as const;
const edit = ['focus', 'type:z', 'type:zz', 'type:be', 'Escape'] as const;
const confirm = ['type:z', 'type:be', 'ArrowDown', 'Enter'] as const;
const controlled = ['focus', 'hold', 'type:be', 'release', 'type:be', 'empty', 'load'] as const;

export const emptyOptionsCases = {
  noData: { empty: true, steps: replaceData },
  noDataFalse: { empty: true, fallback: false, steps: replaceData },
  noDataBlank: { empty: true, fallback: '', steps: replaceData },
  noDataMultiple: { empty: true, multiple: true, steps: replaceData },
  pending: { initiallyClosed: true, empty: true, steps: loadResults },
  pendingCustom: { initiallyClosed: true, empty: true, customInput: true, steps: loadResults },
  pendingMultiple: { initiallyClosed: true, empty: true, multiple: true, steps: loadResults },
  pendingControlled: { empty: true, open: true, steps: ['hold', 'focus', 'load', 'release'] },
  declined: { open: false, empty: true, steps: loadResults },
  filter: { steps: edit },
  filterCustom: { customInput: true, steps: edit },
  filterMultiple: { multiple: true, steps: edit },
  filterBlur: { steps: ['type:z', 'blur', 'focus', 'type:be'] },
  filterTab: { steps: ['type:z', 'Tab', 'focus', 'type:be'] },
  filterMultipleTab: { multiple: true, steps: ['type:z', 'Tab', 'focus', 'type:be'] },
  filterCustomBlur: {
    multiple: true, customInput: true, steps: ['type:z', 'blur', 'focus', 'type:be']
  },
  pendingBlur: { empty: true, steps: ['type:be', 'blur', 'load', 'focus', 'type:ber'] },
  pendingTab: { empty: true, steps: ['type:be', 'Tab', 'load', 'focus', 'type:ber'] },
  pendingMultipleBlur: { multiple: true, empty: true, steps: ['type:be', 'blur', 'load'] },
  pendingMultipleTab: { multiple: true, empty: true, steps: ['type:be', 'Tab', 'load'] },
  navigate: { steps: ['focus', 'ArrowDown', 'ArrowDown', 'empty', 'load', 'Escape'] },
  confirm: { open: true, steps: confirm },
  confirmCustom: { open: true, customInput: true, steps: confirm },
  controlled: { open: true, steps: controlled },
  controlledCustom: { open: true, customInput: true, steps: controlled },
  pendingMultipleCustomTab: {
    multiple: true, customInput: true, empty: true, steps: ['type:be', 'Tab', 'load']
  },
  pendingMultipleKeep: {
    multiple: true, autoClearSearchValue: false, empty: true, steps: ['type:be', 'Tab', 'load']
  },
  filterMultipleKeep: {
    multiple: true, autoClearSearchValue: false, steps: ['type:z', 'Tab', 'focus', 'type:be']
  },
  dataRemovedMultiple: {
    multiple: true, steps: ['type:be', 'empty', 'Tab', 'load', 'focus', 'Escape']
  },
  heldMultipleTab: {
    multiple: true, empty: true, steps: ['hold', 'focus', 'Tab', 'load', 'release']
  },
  heldMultipleExit: {
    multiple: true, empty: true, steps: ['hold', 'focus', 'Tab', 'Tab', 'load', 'release']
  }
} as const satisfies Record<string, EmptyOptionsCase>;

export type EmptyOptionsProfile = keyof typeof emptyOptionsCases;

/** Owner actions update props without moving focus away from the editor. */
export async function actOnEmptyOptions(page: Page, step: Step) {
  const input = page.locator('#empty-options-editor');
  if (step === 'focus') await input.focus();
  else if (step === 'click') await input.click();
  else if (step === 'blur') await input.blur();
  else if (step === 'Tab') {
    // A second Tab must start from the clear button if the first Tab put focus there.
    await page.keyboard.press('Tab');
  }
  else if (step === 'Escape' || step === 'ArrowDown' || step === 'Enter') {
    await input.press(step);
  }
  else if (step.startsWith('type:')) {
    await input.fill(step.slice('type:'.length));
  }
  else {
    await page.locator(`[data-empty-options="${step}"]`).dispatchEvent('click');
  }
  await drainSelectSurface(page);
}

/** Check physical popup visibility independently of the editor's accessibility state. */
export function readEmptyOptions(page: Page) {
  const field = page.locator('#empty-options-editor');
  return field.evaluate((input: HTMLInputElement) => {
    const visibility = { visibilityProperty: true, opacityProperty: true };
    const popup = document.querySelector<HTMLElement>('.ant-select-dropdown');
    let panel = null;
    if (popup?.checkVisibility(visibility)) {
      const items = popup.querySelectorAll(
        '[role="treeitem"], .ant-cascader-menu-item-content, .ant-select-item-option-content'
      );
      const live = popup.querySelector('[aria-live="assertive"]');
      panel = {
        rows: [...items].map(row => row.textContent?.trim()),
        ...(!items.length && { message: popup.innerText.trim() }),
        ...(live && {
          announcement: live.textContent,
          announcementVisible: live.checkVisibility(visibility)
        })
      };
    }

    const log = document.getElementById('empty-options-events');
    return {
      focused: document.activeElement === input,
      ...(document.activeElement?.matches('.ant-select-clear') && { clearFocused: true }),
      query: input.value,
      expanded: input.getAttribute('aria-expanded') === 'true',
      popup: panel,
      events: JSON.parse(log?.textContent ?? '[]') as unknown[][]
    };
  });
}
