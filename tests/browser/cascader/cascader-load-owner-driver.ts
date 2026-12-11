// Follows one option click through a synchronous change of its Cascader owner.
import type { Page } from '@playwright/test';

interface SelectionState {
  changeOnSelect?: boolean;
  multiple?: boolean;
  disabled?: boolean;
  option?: {
    isLeaf?: boolean;
    disabled?: boolean;
    disableCheckbox?: boolean;
  };
}

export interface CascaderLoadOwnerCase {
  id: string;
  initial: SelectionState;
  committed: SelectionState;
  remove?: 'option' | 'field' | 'committed-field';
}

export const cascaderLoadOwnerCases: readonly CascaderLoadOwnerCase[] = [
  {
    id: 'change-on-select-off',
    initial: { changeOnSelect: true },
    committed: { changeOnSelect: false }
  },
  {
    id: 'change-on-select-on',
    initial: { changeOnSelect: false },
    committed: { changeOnSelect: true }
  },
  {
    id: 'become-leaf',
    initial: { changeOnSelect: true },
    committed: { changeOnSelect: true, option: { isLeaf: true } }
  },
  {
    id: 'disable-option',
    initial: { changeOnSelect: true },
    committed: { changeOnSelect: true, option: { disabled: true } }
  },
  {
    id: 'disable-checkbox',
    initial: { changeOnSelect: true },
    committed: { changeOnSelect: true, option: { disableCheckbox: true } }
  },
  {
    id: 'enable-checkbox',
    initial: { changeOnSelect: true, option: { disableCheckbox: true } },
    committed: { changeOnSelect: true }
  },
  {
    id: 'switch-to-multiple',
    initial: { changeOnSelect: true },
    committed: { multiple: true }
  },
  {
    id: 'switch-to-single',
    initial: { multiple: true },
    committed: { changeOnSelect: true }
  },
  {
    id: 'disable-field',
    initial: { changeOnSelect: true },
    committed: { disabled: true, changeOnSelect: true }
  },
  {
    id: 'remove-option',
    initial: { changeOnSelect: true },
    committed: { changeOnSelect: true },
    remove: 'option'
  },
  {
    id: 'remove-field',
    initial: { changeOnSelect: true },
    committed: { changeOnSelect: true },
    remove: 'field'
  },
  {
    id: 'remove-after-commit',
    initial: { changeOnSelect: true },
    committed: { multiple: true },
    remove: 'committed-field'
  }
];

/** Opens the list, clicks its lazy branch, and reads the owner and popup together. */
export async function observeCascaderLoadOwner(page: Page) {
  await page.locator('.load-owner-trigger').click();
  await page.locator('.ant-cascader-dropdown:visible li[data-path-key="lazy"]').click();

  const output = page.locator('#cascader-load-owner-events');
  return output.evaluate(async element => {
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    const input = document.getElementById('cascader-load-owner');
    return {
      events: JSON.parse(element.textContent || '[]') as unknown[][],
      expanded: input?.getAttribute('aria-expanded') ?? null
    };
  });
}
