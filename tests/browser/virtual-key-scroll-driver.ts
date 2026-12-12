// Exercises key and index requests against the public virtual Table, Tree and Select refs.
import type { Page } from '@playwright/test';

export interface VirtualKeyScrollProfile {
  id: string;
  component: 'table' | 'tree' | 'select';
  change: 'insert' | 'remove' | 'reorder';
  index?: number;
}

export type VirtualKey = string | number;
export interface VirtualKeyRow {
  key: VirtualKey;
  value: VirtualKey;
  title: string;
  label: string;
}

export const virtualKeyScrollProfiles: readonly VirtualKeyScrollProfile[] = [
  { id: 'table-insert', component: 'table', change: 'insert' },
  { id: 'table-remove', component: 'table', change: 'remove' },
  { id: 'tree-insert-zero', component: 'tree', change: 'insert' },
  { id: 'tree-reorder', component: 'tree', change: 'reorder' },
  { id: 'tree-index', component: 'tree', change: 'insert', index: 36 },
  { id: 'select-insert', component: 'select', change: 'insert' },
  { id: 'select-reorder', component: 'select', change: 'reorder' },
  { id: 'select-index', component: 'select', change: 'insert', index: 36 }
];

export const virtualKeyScrollStart = 96;
export const virtualKeyScrollOffset = 7;
export const virtualKeyScrollHeight = 180;
const viewportSelectors = {
  table: '[data-ant-table-virtual], .ant-table-tbody-virtual-holder',
  tree: '.ant-tree-list-holder',
  select: '.ant-select-dropdown-list-holder, .ant-select-dropdown .rc-virtual-list-holder'
};

/** Addresses a stable key or the ordinal selected by the explicit index control. */
export function virtualKeyScrollTarget(
  profile: VirtualKeyScrollProfile
): { key: VirtualKey; } | { index: number; } {
  if (profile.index !== undefined) {
    return { index: profile.index };
  }
  return { key: profile.component === 'tree' ? 0 : 'row-36' };
}

/** Builds identical records in the original and updated order for both ports. */
export function virtualKeyScrollRows(profile: VirtualKeyScrollProfile, updated = false) {
  /** Shares a key between Tree, the Table row and the Select option. */
  function row(key: VirtualKey): VirtualKeyRow {
    const title = `Record ${key}`;
    return { key, value: key, title, label: title };
  }

  const target = virtualKeyScrollTarget(profile);
  const rows = Array.from({ length: 72 }, (_, index) =>
    row(index === 36 && 'key' in target ? target.key : `row-${index}`)
  );
  if (!updated) {
    return rows;
  }
  switch (profile.change) {
    case 'insert': {
      const prefix = Array.from({ length: 8 }, (_, index) => row(`added-${index}`));
      return [...prefix, ...rows];
    }
    case 'remove':
      return [...rows.slice(0, 36), ...rows.slice(37)];
    case 'reorder':
      return [...rows.slice(0, 36), ...rows.slice(37, 58), rows[36], ...rows.slice(58)];
  }
}

/** Measures the intended target from the scrollable body edge, excluding the native Table header. */
export function virtualKeyScrollPosition(settings: {
  selector: string;
  component: VirtualKeyScrollProfile['component'];
  key: VirtualKey;
}) {
  const { selector, component, key } = settings;
  const viewport = document.querySelector<HTMLElement>(selector);
  if (!viewport) {
    throw new Error(`Missing ${component} scroll container`);
  }

  const escaped = CSS.escape(String(key));
  const marker = viewport.querySelector(`[data-virtual-probe-key="${escaped}"]`);
  const row = component === 'table' ? viewport.querySelector(`[data-row-key="${escaped}"]`)
    : marker?.closest(component === 'tree' ? '.ant-tree-treenode' : '.ant-select-item-option');
  const bounds = viewport.getBoundingClientRect();
  const header = viewport.matches('[data-ant-table-virtual]') ? viewport.querySelector('thead')
    : undefined;
  const visibleTop = bounds.top + (header?.getBoundingClientRect().height ?? 0);
  const rowBounds = row?.getBoundingClientRect();
  return {
    top: Math.round(viewport.scrollTop),
    gap: rowBounds ? Math.round(rowBounds.top - visibleTop) : null,
    visible: !!(rowBounds && rowBounds.top >= visibleTop - 0.5
      && rowBounds.bottom <= bounds.bottom + 0.5)
  };
}

/** Sends the scroll request while the owner replaces data and lets the measured window settle. */
export async function observeVirtualKeyScroll(page: Page, profile: VirtualKeyScrollProfile) {
  const { component } = profile;
  const selector = viewportSelectors[component];
  const target = virtualKeyScrollTarget(profile);
  const key = 'key' in target ? target.key : 'row-28';
  const settings = { selector, component, key };
  await page.locator(selector).waitFor();
  await page.getByRole('button', { name: 'Set initial position' }).click();
  await settle();
  const before = await page.evaluate(virtualKeyScrollPosition, settings);

  await page.getByRole('button', { name: 'Request scroll and update' }).click();
  await settle();
  const after = await page.evaluate(virtualKeyScrollPosition, settings);
  return { before, after };

  /** Reads the viewport after the layout retries and native scroll events. */
  async function settle() {
    await page.evaluate(async () => {
      for (let frame = 0; frame < 6; frame++) {
        await new Promise(requestAnimationFrame);
      }
    });
  }
}
