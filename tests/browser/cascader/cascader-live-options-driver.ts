// Applies live option replacements and reads Cascader's visible columns and public events.
import type { Page } from '@playwright/test';
import type { CascaderOption } from '@woodger/antd';
import { drainSelectSurface } from '../select-surface-driver.ts';

type Update = 'child' | 'root-leaf' | 'root-removed' | 'disabled-parent' | 'label';
type Step = 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Enter' | 'update' | 'restore' | `search:${string}`;

export interface CascaderLiveCase {
  update: Update;
  steps: readonly Step[];
  multiple?: boolean;
  changeOnSelect?: boolean;
  updateOnEnter?: boolean;
  keepMissingValue?: boolean;
  customInput?: boolean;
  rtl?: boolean;
}

const path = ['ArrowDown', 'ArrowRight', 'ArrowRight'] as const;
const updated = [...path, 'update'] as const;
const confirm = [...updated, 'Enter'] as const;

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
  'update-search-result': { update: 'label', steps: ['search:Old', 'ArrowDown', 'update', 'Enter'] }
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
function readCascaderLiveFocus(page: Page) {
  return page.locator('#cascader-live-editor').evaluate((editor: HTMLInputElement) => {
    const doc = editor.ownerDocument;
    const open = editor.getAttribute('aria-expanded') === 'true';
    const rows = open ? doc.querySelectorAll('.ant-cascader-menu-item-active .ant-cascader-menu-item-content') : [];
    const activeId = editor.getAttribute('aria-activedescendant');
    const target = activeId ? doc.getElementById(activeId) : null;
    const output = doc.getElementById('cascader-live-events');
    if (!output?.textContent) throw new Error('Missing the Cascader live option events');

    return {
      open,
      query: editor.value,
      focus: doc.activeElement === editor ? 'editor' : doc.activeElement?.id || doc.activeElement?.localName,
      active: Array.from(rows, row => row.textContent?.trim()),
      aria: { present: activeId !== null, label: target?.textContent?.trim() ?? null },
      events: JSON.parse(output.textContent) as unknown[][]
    };
  });
}

/** Keeps focus in the same editor through owner updates while replaying physical keys. */
export async function observeCascaderLiveOptions(page: Page, settings: CascaderLiveCase) {
  const editor = page.locator('#cascader-live-editor');
  await editor.focus();
  await drainSelectSurface(page);
  const frames = [{ step: 'ready', ...await readCascaderLiveFocus(page) }];

  for (const step of settings.steps) {
    if (step === 'update' || step === 'restore') {
      await page.locator(`#cascader-live-${step}`).dispatchEvent('click');
    }
    else if (step.startsWith('search:')) {
      await editor.fill(step.slice('search:'.length));
    }
    else {
      await page.keyboard.press(step);
    }

    await drainSelectSurface(page);
    frames.push({ step, ...await readCascaderLiveFocus(page) });
  }
  return frames;
}
