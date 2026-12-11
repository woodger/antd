export interface PendingScrollRow {
  key: string;
  label: string;
  children?: PendingScrollRow[];
}

export const pendingScrollProfiles = ['insert', 'expand', 'latest'] as const;
export type PendingScrollProfile = typeof pendingScrollProfiles[number];
export const pendingScrollOffset = 8;
export const pendingScrollParent = 'row-38';
export const pendingScrollFirstKey = 'new-first';
export const pendingScrollLastKey = 'new-last';

/** Builds the same initial data and owner updates for both versions of Table. */
export function pendingScrollRows(profile: PendingScrollProfile, updated = false): PendingScrollRow[] {
  const base: PendingScrollRow[] = Array.from({ length: 72 }, (_, index) => ({
    key: `row-${index}`, label: `Row ${index}`
  }));
  const first = { key: pendingScrollFirstKey, label: 'First new row' };
  const last = { key: pendingScrollLastKey, label: 'Last new row' };

  if (profile === 'expand') {
    return base.map(row => row.key === pendingScrollParent
      ? { ...row, children: [first, last] } : row);
  }
  if (updated) {
    return [...base.slice(0, 24), first, ...base.slice(24, 49), last, ...base.slice(49)];
  }
  return base;
}

/** Measures the target from the body edge in both the split and semantic tables. */
export function pendingScrollPosition({ rootId, key }: { rootId: string; key: string; }) {
  const root = document.getElementById(rootId);
  const native = root?.querySelector<HTMLElement>('[data-ant-table-virtual]');
  const viewport = native ?? root?.querySelector<HTMLElement>('.ant-table-tbody-virtual-holder');
  const row = viewport?.querySelector<HTMLElement>(`[data-row-key="${CSS.escape(key)}"]`);
  if (!viewport || !row) {
    return { rendered: false, inView: false, topGap: null };
  }

  const bounds = viewport.getBoundingClientRect();
  const headerHeight = native?.querySelector('thead')?.offsetHeight ?? 0;
  const bodyTop = bounds.top + headerHeight;
  const rowBounds = row.getBoundingClientRect();
  const topGap = Math.round(rowBounds.top - bodyTop);
  return { rendered: true, inView: topGap >= 0 && rowBounds.bottom <= bounds.bottom, topGap };
}
