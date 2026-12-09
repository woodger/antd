import type { TableScrollConfig } from '@woodger/antd';

export const ordinaryScrollProfiles = ['page', 'ancestor', 'short', 'bounded', 'styled'] as const;
export type OrdinaryScrollProfile = typeof ordinaryScrollProfiles[number];

interface OrdinaryScrollCase {
  key: string;
  target: TableScrollConfig;
  clip: 'page' | 'ancestor' | 'body';
  edge: 'start' | 'center' | 'end';
  scroll?: { y: number; };
  contentStyle?: { maxHeight: string; overflowY: 'auto'; };
  short?: boolean;
}

export const ordinaryScrollCases: Record<OrdinaryScrollProfile, OrdinaryScrollCase> = {
  page: { key: 'row-24', target: { key: 'row-24' }, clip: 'page', edge: 'end' },
  ancestor: {
    key: 'row-23', target: { index: 23, align: 'center', offset: -9 },
    clip: 'ancestor', edge: 'center'
  },
  short: {
    key: 'row-1', target: { index: 1, align: 'start' }, clip: 'page', edge: 'start',
    scroll: { y: 180 }, short: true
  },
  bounded: {
    key: 'row-24', target: { key: 'row-24', align: 'start', offset: -9 },
    clip: 'body', edge: 'start', scroll: { y: 180 }
  },
  styled: {
    key: 'row-24', target: { key: 'row-24', align: 'start', offset: -11 },
    clip: 'body', edge: 'start', contentStyle: { maxHeight: '180px', overflowY: 'auto' }
  }
};

/** Keeps the key and index addresses identical in the public React and Svelte fixtures. */
export function ordinaryScrollRows(short = false) {
  return Array.from({ length: short ? 2 : 46 }, (_, index) => ({
    key: `row-${index}`, label: `Record ${index}`
  }));
}

/** Measures the row against the page, author scroll area, or table body selected by the case. */
export function ordinaryScrollObservation(
  { rootId, profile, key, clip, edge }: {
    rootId: string;
    profile: OrdinaryScrollProfile;
    key: string;
    clip: OrdinaryScrollCase['clip'];
    edge: OrdinaryScrollCase['edge'];
  }
) {
  const root = document.getElementById(rootId);
  const native = root?.querySelector<HTMLElement>('[data-ant-table-part="content"]');
  const body = native ?? root?.querySelector<HTMLElement>('.ant-table-body, .ant-table-content');
  const outer = root?.querySelector<HTMLElement>('[data-outer-scroll]');
  const row = body?.querySelector<HTMLElement>(`[data-row-key="${CSS.escape(key)}"]`);
  if (!body || !row || clip === 'ancestor' && !outer) {
    throw new Error('Missing ordinary Table scroll fixture');
  }

  const viewport = clip === 'body' ? body : clip === 'ancestor' ? outer : undefined;
  const bounds = viewport?.getBoundingClientRect();
  const headerHeight = profile === 'bounded' ? native?.querySelector('thead')?.offsetHeight ?? 0 : 0;
  const top = (bounds?.top ?? 0) + headerHeight;
  const bottom = bounds?.bottom ?? window.innerHeight;
  const rowBounds = row.getBoundingClientRect();
  const visible = rowBounds.top >= top - 1 && rowBounds.bottom <= bottom + 1;

  const fromTop = rowBounds.top - top;
  const fromBottom = bottom - rowBounds.bottom;
  const gap = edge === 'start' ? fromTop : edge === 'end' ? fromBottom : (fromTop - fromBottom) / 2;
  return {
    pageMoved: window.scrollY > 0,
    ancestorMoved: Boolean(outer && outer.scrollTop > 0),
    tableMoved: body.scrollTop > 0,
    visible,
    gap: visible ? Math.round(gap) : null
  };
}
