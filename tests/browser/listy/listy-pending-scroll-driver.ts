// Exercises Listy key requests across data updates using the public scrollTo ref.
import type { Page } from '@playwright/test';

export interface ListyPendingRow {
  key: string;
  group: string;
}

export interface ListyPendingProfile {
  id: 'insert' | 'reorder' | 'remove' | 'regroup' | 'arrive' | 'group' | 'latest';
  key: string;
  grouped?: true;
  header?: true;
}

export const listyPendingProfiles: readonly ListyPendingProfile[] = [
  { id: 'insert', key: 'row-36' },
  { id: 'reorder', key: 'row-36' },
  { id: 'remove', key: 'row-36' },
  { id: 'regroup', key: 'row-31', grouped: true },
  { id: 'arrive', key: 'incoming', grouped: true },
  { id: 'group', key: 'B', grouped: true, header: true },
  { id: 'latest', key: 'row-36' }
];

export const listyPendingOffset = 7;
export const listyPendingStart = 96;
export const listyPendingHeight = 160;
export const listyPendingHeaderHeights: Record<string, number> = { A: 22, B: 30, C: 46 };
export const listyPendingStyles = {
  item: { height: 32, borderWidth: 0, padding: 0 },
  groupHeader: { borderWidth: 0, padding: 0 }
};
export const listyPendingTheme = {
  token: { motion: false },
  components: { Listy: { itemPaddingBlock: 5 } }
};

/** Builds the same data before and after the owner updates the list. */
export function listyPendingRows(profile: ListyPendingProfile, updated = false): ListyPendingRow[] {
  const groups = ['A', 'B', 'C'];
  const rows = Array.from({ length: 72 }, (_, index) => ({
    key: `row-${index}`, group: groups[Math.floor(index / 24)]
  }));
  if (!updated) {
    return rows;
  }

  switch (profile.id) {
    case 'insert': {
      const additions = Array.from({ length: 8 }, (_, index) => ({
        key: `added-${index}`, group: 'A'
      }));
      return [...additions, ...rows];
    }
    case 'reorder':
      return [...rows.slice(0, 36), ...rows.slice(37, 57), rows[36], ...rows.slice(57)];
    case 'remove':
      return rows.filter(row => row.key !== profile.key);
    case 'regroup': {
      const moved = { key: profile.key, group: 'C' };
      return [...rows.slice(0, 31), ...rows.slice(32, 55), moved, ...rows.slice(55)];
    }
    case 'arrive': {
      const added = { key: profile.key, group: 'C' };
      return [...rows.slice(0, 55), added, ...rows.slice(55)];
    }
    case 'group':
      return [...rows.slice(48), ...rows.slice(0, 48)];
    default:
      return rows;
  }
}

/** Measures the target against the viewport and the visible sticky header. */
export function listyPendingPosition(profile: ListyPendingProfile) {
  const root = document.querySelector('.listy-pending-scroll');
  const viewport = root?.querySelector<HTMLElement>('.ant-listy-holder');
  if (!root || !viewport) {
    throw new Error('Missing Listy viewport');
  }

  const targetSelector = profile.header ? 'data-probe-group' : 'data-probe-row';
  const target = viewport.querySelector(`[${targetSelector}="${CSS.escape(profile.key)}"]`);
  const sticky = root.querySelector('.ant-listy-group-header-fixed');
  const stickyTitle = sticky?.querySelector('[data-probe-group]');
  const bounds = viewport.getBoundingClientRect();
  const targetBounds = target?.parentElement?.getBoundingClientRect();
  const stickyBounds = sticky?.getBoundingClientRect();
  const visibleTop = !profile.header && stickyBounds
    ? Math.max(bounds.top, stickyBounds.bottom) : bounds.top;

  return {
    top: Math.round(viewport.scrollTop),
    gap: targetBounds ? Math.round(targetBounds.top - bounds.top) : null,
    visible: !!(targetBounds && targetBounds.top >= visibleTop - 0.5
      && targetBounds.bottom <= bounds.bottom + 0.5),
    sticky: stickyTitle?.getAttribute('data-probe-group') ?? null
  };
}

/** Measures the real group headers before requesting a target under a sticky header. */
export async function observeListyPendingScroll(page: Page, profile: ListyPendingProfile) {
  if (profile.grouped) {
    for (const group of ['A', 'B', 'C']) {
      await page.getByRole('button', { name: `Measure group ${group}` }).click();
      await page.locator(`.ant-listy-holder [data-probe-group="${group}"]`).waitFor();
      await settle();
    }
  }

  await page.getByRole('button', { name: 'Set initial position' }).click();
  await settle();
  const before = await page.evaluate(listyPendingPosition, profile);
  await page.getByRole('button', { name: 'Request Listy position' }).click();
  await settle();
  const after = await page.evaluate(listyPendingPosition, profile);
  return { before, after };

  /** Samples the committed window after measurement and scroll events finish. */
  async function settle() {
    await page.evaluate(async () => {
      for (let frame = 0; frame < 6; frame++) {
        await new Promise(requestAnimationFrame);
      }
    });
  }
}
