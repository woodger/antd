// Measures the visible Select surface and its chosen label in a Pagination options row.
import type { Page } from '@playwright/test';

interface PageSizeOption {
  value: number;
  label: string;
}

export interface PaginationSizeLayoutCase {
  id: string;
  size?: 'small' | 'large';
  direction?: 'rtl';
  itemsPerPage?: string;
  pageSize?: number;
  options?: PageSizeOption[];
  updatedOptions?: PageSizeOption[];
  selectWidth?: number;
}

const shortOptions = [{ value: 10, label: 'Ten' }, { value: 20, label: 'Twenty' }];
const longOptions = [
  { value: 10, label: 'Ten entries on every page' },
  { value: 20, label: 'Twenty entries on every page' }
];

export const paginationSizeLayoutCases: readonly PaginationSizeLayoutCase[] = [
  { id: 'default' },
  { id: 'small', size: 'small' },
  { id: 'localized', pageSize: 100, itemsPerPage: 'записей на странице' },
  { id: 'short-label', options: shortOptions },
  { id: 'long-label', options: longOptions },
  { id: 'rtl-large', direction: 'rtl', size: 'large', options: longOptions },
  { id: 'fixed-width', options: longOptions, selectWidth: 150 },
  { id: 'small-fixed-width', options: shortOptions, selectWidth: 72 },
  { id: 'updates-label', options: shortOptions, updatedOptions: longOptions }
];

/** Reads the width of the actual anchor and any clipping of the visible option label. */
export function snapshotPaginationSizeLayout() {
  const control = document.querySelector('#pagination-size-layout .ant-select');
  const selection = control?.querySelector<HTMLElement>('[data-ant-select-value], .ant-select-content-value');
  const label = selection ?? control?.querySelector<HTMLElement>('.ant-select-content');
  if (!control || !label) throw new Error('Missing page size selector or its label');

  const box = control.getBoundingClientRect();
  const slot = control.closest('.ant-pagination-options-size-changer-select') ?? control;
  return {
    width: Math.round(box.width * 2) / 2,
    slotWidth: Math.round(slot.getBoundingClientRect().width * 2) / 2,
    height: Math.round(box.height * 2) / 2,
    text: label.textContent ?? '',
    clipped: label.scrollWidth > label.clientWidth
  };
}

/** Records the selected label, search state, and actual popup width after a live change. */
export async function readPaginationSizeLayoutFrame(page: Page) {
  const layout = await page.evaluate(snapshotPaginationSizeLayout);
  const state = await page.evaluate(() => {
    const editor = document.querySelector<HTMLInputElement>('#pagination-size-layout input[role="combobox"]');
    const menus = document.querySelectorAll<HTMLElement>('.ant-select-dropdown');
    const menu = [...menus].find(element => !element.hidden && element.getClientRects().length > 0
      && !element.classList.contains('ant-select-dropdown-hidden'));
    const events = document.getElementById('pagination-layout-events');
    return {
      focused: editor === document.activeElement,
      query: menu ? editor?.value ?? '' : null,
      popupWidth: menu ? Math.round(menu.getBoundingClientRect().width * 2) / 2 : null,
      events: JSON.parse(events?.textContent ?? '[]') as unknown[][]
    };
  });
  return { layout, ...state };
}
