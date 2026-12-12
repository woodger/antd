// Exercises live option and search updates through the same Cascader editor and menu.
import type { Page } from '@playwright/test';
import type { CascaderOption } from '@woodger/antd';
import { drainSelectSurface } from '../select-surface-driver.ts';

type Update = 'child' | 'root-leaf' | 'root-removed' | 'disabled-parent' | 'label';
type Step = 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Enter' | 'update' | 'restore'
  | 'press-disabled' | 'double-click-disabled' | `search:${string}`
  | 'disable-search' | 'enable-search' | 'Escape' | 'blur' | 'focus' | 'clear' | 'click-result';

export interface CascaderLiveCase {
  update?: Update;
  steps: readonly Step[];
  multiple?: boolean;
  changeOnSelect?: boolean;
  updateOnEnter?: boolean;
  keepMissingValue?: boolean;
  searchValue?: string;
  selectedSouth?: boolean;
  customInput?: boolean;
  rtl?: boolean;
}

const path = ['ArrowDown', 'ArrowRight', 'ArrowRight'] as const;
const updated = [...path, 'update'] as const;
const confirm = [...updated, 'Enter'] as const;
const hideSearch = ['search:Old', 'ArrowDown', 'disable-search'] as const;
const confirmHidden = [...hideSearch, 'Enter', 'enable-search'] as const;
const reopen = [...hideSearch, 'Escape', 'enable-search', 'ArrowDown', 'Enter'] as const;
const release = ['ArrowDown', 'disable-search', 'Enter', 'enable-search', 'Enter'] as const;

export const cascaderLiveCases = {
  'multiple-ancestor': { update: 'child', steps: confirm, multiple: true },
  'single-ancestor': { update: 'child', steps: confirm, changeOnSelect: true },
  'ineligible-ancestor': { update: 'child', steps: confirm },
  'ancestor-becomes-leaf': { update: 'root-leaf', steps: confirm },
  'replace-during-keydown': {
    update: 'child', steps: [...path, 'Enter'], changeOnSelect: true, updateOnEnter: true
  },
  'rtl-replacement-editor': {
    update: 'child', steps: ['ArrowDown', 'ArrowLeft', 'ArrowLeft', 'update', 'Enter'],
    changeOnSelect: true, customInput: true, rtl: true
  },
  'remove-whole-path': { update: 'root-removed', steps: [...confirm, 'ArrowDown', 'Enter'] },
  'path-reappears': { update: 'child', steps: [...updated, 'restore', 'Enter'] },
  'disabled-ancestor': {
    update: 'disabled-parent', steps: [...confirm, 'restore', 'Enter'], changeOnSelect: true
  },
  'enter-replacement-child': { update: 'child', steps: [...updated, 'ArrowRight', 'Enter'] },
  'keep-missing-selection': {
    update: 'child', steps: ['update', 'Enter'], keepMissingValue: true, changeOnSelect: true
  },
  'remove-search-result': {
    update: 'child', steps: ['search:Old', 'ArrowDown', 'update', 'Enter'], multiple: true
  },
  'update-search-result': { update: 'label', steps: ['search:Old', 'ArrowDown', 'update', 'Enter'] },
  'disabled-option-press': { steps: ['ArrowDown', 'ArrowDown', 'press-disabled', 'Enter'] },
  'disabled-result-press': { steps: ['search:Locked', 'press-disabled'], multiple: true },
  'disabled-result-replacement-editor': {
    steps: ['search:Locked', 'press-disabled'], multiple: true, customInput: true
  },
  'disabled-option-double-click': { steps: ['double-click-disabled'], changeOnSelect: true },
  'hide-search-single': { steps: confirmHidden },
  'hide-search-multiple': { steps: confirmHidden, multiple: true },
  'hide-search-selected': { steps: confirmHidden, selectedSouth: true },
  'hide-search-navigate': { steps: ['search:Old', 'disable-search', 'ArrowDown', 'Enter'] },
  'hide-search-click': { steps: ['search:Old', 'disable-search', 'click-result'] },
  'hide-search-clear': { steps: [...hideSearch, 'clear', 'enable-search'] },
  'hide-search-replacement': {
    steps: [...hideSearch, 'enable-search', 'Enter'], customInput: true, rtl: true
  },
  'hide-search-updated': { steps: [...hideSearch, 'update', 'Enter'], update: 'label' },
  'hide-search-removed': {
    steps: [...hideSearch, 'update', 'Enter', 'restore', 'Enter'], update: 'child', multiple: true
  },
  'hide-search-escape': { steps: reopen },
  'hide-search-escape-multiple': { steps: reopen, multiple: true },
  'hide-search-blur': {
    steps: [...hideSearch, 'blur', 'enable-search', 'focus', 'ArrowDown'], multiple: true
  },
  'hide-search-controlled': { steps: release, searchValue: 'Old' },
  'hide-search-controlled-multiple': { steps: release, searchValue: 'Old', multiple: true }
} as const satisfies Record<string, CascaderLiveCase>;

export type CascaderLiveProfile = keyof typeof cascaderLiveCases;

export const cascaderLiveViewport = { width: 960, height: 640 };
export const cascaderMissingPath = [0, 'alpha', 'old'] as const;

/** Creates options with a numeric parent and a leaf whose availability or label can change. */
export function makeCascaderOptions(update?: Update): CascaderOption[] {
  const replaceChild = update === 'child' || update === 'disabled-parent';
  const branch: CascaderOption = {
    value: 'alpha', label: 'Alpha', disabled: update === 'disabled-parent',
    children: [replaceChild ? { value: 'new', label: 'New' }
      : { value: 'old', label: update === 'label' ? 'Old updated' : 'Old' }]
  };
  const north: CascaderOption = update === 'root-leaf' ? { value: 0, label: 'North now a leaf' } : {
    value: 0, label: 'North', children: [branch, { value: 'beta', label: 'Beta' }]
  };
  return [
    ...(update === 'root-removed' ? [] : [north]),
    { value: 1, label: 'South' },
    { value: 2, label: 'Locked', disabled: true }
  ];
}

/** Captures the highlighted path separately from the editor's accessible target. */
function readCascaderLiveFocus(page: Page, trackSearch: boolean) {
  return page.locator('#cascader-live-editor').evaluate((editor: HTMLInputElement, track) => {
    const doc = editor.ownerDocument;
    const open = editor.getAttribute('aria-expanded') === 'true';
    const rows = open ? doc.querySelectorAll('.ant-cascader-menu-item-active .ant-cascader-menu-item-content') : [];
    const activeId = editor.getAttribute('aria-activedescendant');
    const target = activeId ? doc.getElementById(activeId) : null;
    const output = doc.getElementById('cascader-live-events');
    if (!output?.textContent) throw new Error('Missing the Cascader live option events');

    // The editable text, prompt and selected label can change independently of the filtered rows.
    const prompt = doc.getElementById('cascader-live-prompt');
    const selected = doc.getElementById('cascader-live-selection');
    const visibility = { visibilityProperty: true, opacityProperty: true };
    const menu = track && open ? doc.querySelectorAll('.ant-cascader-menu-item') : [];
    return {
      open,
      query: editor.value,
      ...(track && {
        readOnly: editor.readOnly,
        placeholder: Boolean(prompt?.checkVisibility(visibility)),
        selection: selected?.checkVisibility(visibility) ? selected.textContent : null,
        clear: Boolean(doc.querySelector('.ant-select-clear')),
        highlights: Array.from(
          open ? doc.querySelectorAll('.ant-cascader-menu-item-keyword') : [],
          item => item.textContent
        ),
        titles: Array.from(menu, item => {
          const role = '[role=menuitemcheckbox]';
          const target = item.matches(role) ? item : item.querySelector(role);
          return target?.getAttribute('title') ?? null;
        }),
        options: Array.from(menu, item => item.textContent?.trim())
      }),
      focus: doc.activeElement === editor ? 'editor' : doc.activeElement?.id || doc.activeElement?.localName,
      active: Array.from(rows, row => row.textContent?.trim()),
      aria: { present: activeId !== null, label: target?.textContent?.trim() ?? null },
      events: JSON.parse(output.textContent) as unknown[][]
    };
  }, trackSearch);
}

/** Sends a physical press to the disabled option, including the native button when present. */
async function pressDisabledOption(page: Page, doubleClick: boolean) {
  const row = page.locator('.ant-cascader-menu-item-disabled')
    .filter({ has: page.getByText('Locked', { exact: true }) });
  const button = row.locator('button[role="menuitemcheckbox"]');
  const target = await button.count() ? button : row;

  if (doubleClick) {
    await target.dblclick({ force: true });
  }
  else {
    await target.click({ force: true });
  }
}

/** Replays owner updates and physical keyboard or pointer actions on the open selector. */
export async function observeCascaderLiveOptions(page: Page, settings: CascaderLiveCase) {
  const editor = page.locator('#cascader-live-editor');
  const trackSearch = settings.steps.includes('disable-search');
  await editor.focus();
  await drainSelectSurface(page);
  const frames = [{ step: 'ready', ...await readCascaderLiveFocus(page, trackSearch) }];

  for (const step of settings.steps) {
    if (step === 'update' || step === 'restore'
      || step === 'disable-search' || step === 'enable-search') {
      await page.locator(`#cascader-live-${step}`).dispatchEvent('click');
    }
    else if (step === 'clear') {
      await page.locator('.ant-select-clear').click();
    }
    else if (step === 'click-result') {
      await page.locator('.ant-cascader-menu-item-content').filter({ hasText: 'Old' }).click();
    }
    else if (step === 'blur') {
      await editor.blur();
    }
    else if (step === 'focus') {
      await editor.focus();
    }
    else if (step.startsWith('search:')) {
      await editor.fill(step.slice('search:'.length));
    }
    else if (step === 'press-disabled' || step === 'double-click-disabled') {
      await pressDisabledOption(page, step === 'double-click-disabled');
    }
    else {
      await page.keyboard.press(step);
    }

    await drainSelectSurface(page);
    frames.push({ step, ...await readCascaderLiveFocus(page, trackSearch) });
  }
  return frames;
}
