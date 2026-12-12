import type { Page } from '@playwright/test';

export interface ProviderSearchOption {
  value?: string;
  label: string;
  alias?: string;
  code?: string;
  rank: number;
  options?: ProviderSearchOption[];
}

export const providerSearchOptions: ProviderSearchOption[] = [
  { value: 'gold literal', label: 'Literal', rank: 0 },
  { label: 'Palette', rank: 5, options: [
    { value: 'saffron', label: 'Saffron', alias: 'gold', rank: 1 },
    { value: 'amber', label: 'Amber', code: 'gold', rank: 4 },
    { value: 'plum', label: 'Plum', alias: 'purple', rank: 2 }
  ] },
  { value: 'teal', label: 'Teal', alias: 'blue', rank: 3 },
  { value: 'navy', label: 'Navy', code: 'blue', rank: 6 }
];

export const providerSearchCommands = [
  'ascending', 'local', 'inherit', 'no-filter', 'empty-query', 'gold-query', 'release'
] as const;
export type ProviderSearchCommand = typeof providerSearchCommands[number];

type ProviderSearchStep = ProviderSearchCommand | 'focus' | 'local-edit' | 'type'
  | 'select' | 'free-edit';

const queryActions = [
  'focus', 'type', 'empty-query', 'gold-query', 'select', 'release', 'free-edit'
] as const;
export const providerSearchProfiles = {
  sorting: ['focus', 'ascending', 'local', 'local-edit', 'inherit', 'no-filter'],
  controlled: queryActions,
  textarea: queryActions,
  release: ['focus', 'type', 'release', 'free-edit'],
  empty: ['focus', 'type']
} as const satisfies Record<string, readonly ProviderSearchStep[]>;
export type ProviderSearchProfile = keyof typeof providerSearchProfiles;

/** Uses the same public gestures and owner updates for each implementation. */
export async function performProviderSearchStep(page: Page, step: ProviderSearchStep) {
  const editor = page.locator('#provider-search-editor');
  switch (step) {
    case 'focus':
      await editor.focus();
      break;
    case 'local-edit':
      await editor.fill('gold literal');
      break;
    case 'type':
      await editor.fill('typed');
      break;
    case 'select':
      await page.getByRole('option', { name: 'Amber', exact: true }).click();
      break;
    case 'free-edit':
      await editor.fill('blue');
      break;
    default: await page.locator(`[data-search-command="${step}"]`).dispatchEvent('click');
  }
}

/** Reads visible options, the accepted editor value, and side effects after an owner action. */
export async function readProviderSearch(page: Page) {
  await page.locator('[data-search-command="sample"]').dispatchEvent('click');
  return page.evaluate(() => {
    const editor = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      '#provider-search-editor'
    );
    const record = document.querySelector('#provider-search-record');
    if (!editor || !record?.textContent) {
      throw new Error('Missing AutoComplete provider search fixture');
    }

    const open = editor.getAttribute('aria-expanded') === 'true';
    const visiblePopup = Array.from(document.querySelectorAll<HTMLElement>('.ant-select-dropdown'))
      .find(node => node.getClientRects().length && !node.classList.contains('ant-select-dropdown-hidden'));
    /** Closed popups can keep the previous rows mounted. */
    function labels(selector: string) {
      return open && visiblePopup
        ? Array.from(visiblePopup.querySelectorAll(selector), row => row.textContent?.trim() ?? '')
        : [];
    }
    return {
      value: editor.value,
      focused: editor === document.activeElement,
      open,
      options: labels('[role="option"]'),
      groups: labels('.ant-select-item-group'),
      ...JSON.parse(record.textContent) as { events: unknown[][]; queries: string[]; }
    };
  });
}
