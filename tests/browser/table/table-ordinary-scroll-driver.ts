import type { TableScrollConfig } from '@woodger/antd';

export const ordinaryScrollProfiles = [
  'page', 'ancestor', 'short', 'bounded', 'styled',
  'bounded-page', 'bounded-ancestor', 'bounded-visible', 'bounded-start'
] as const;
export type OrdinaryScrollProfile = typeof ordinaryScrollProfiles[number];

interface OrdinaryScrollCase {
  key: string;
  target: TableScrollConfig;
  clip: 'page' | 'ancestor' | 'body';
  edge: 'start' | 'center' | 'end';
  scroll?: { y: number; };
  contentStyle?: { maxHeight: string; overflowY: 'auto'; };
  short?: boolean;
  space?: { before?: number; after?: number; };
  measureBody?: boolean;
}

export const ordinaryScrollCases: Record<OrdinaryScrollProfile, OrdinaryScrollCase> = {
  page: { key: 'row-24', target: { key: 'row-24' }, clip: 'page', edge: 'end' },
  ancestor: {
    key: 'row-23', target: { index: 23, align: 'center', offset: -9 },
    clip: 'ancestor', edge: 'center'
  },
  short: {
    key: 'row-1', target: { index: 1, align: 'start' }, clip: 'page', edge: 'start',
    scroll: { y: 180 }, short: true, space: { before: 840, after: 760 }
  },
  bounded: {
    key: 'row-24', target: { key: 'row-24', align: 'start', offset: -9 },
    clip: 'body', edge: 'start', scroll: { y: 180 }
  },
  styled: {
    key: 'row-24', target: { key: 'row-24', align: 'start', offset: -11 },
    clip: 'body', edge: 'start', contentStyle: { maxHeight: '180px', overflowY: 'auto' }
  },
  'bounded-page': {
    key: 'row-24', target: { key: 'row-24', align: 'start', offset: -9 },
    clip: 'page', edge: 'start', scroll: { y: 180 },
    space: { before: 840, after: 760 }, measureBody: true
  },
  'bounded-ancestor': {
    key: 'row-24', target: { index: 24, align: 'end', offset: 11 },
    clip: 'ancestor', edge: 'end', scroll: { y: 180 },
    space: { before: 480, after: 450 }, measureBody: true
  },
  'bounded-visible': {
    key: 'row-24', target: { key: 'row-24' }, clip: 'body', edge: 'end',
    scroll: { y: 180 }, space: { after: 760 }
  },
  'bounded-start': {
    key: 'row-24', target: { index: 24, align: 'start' },
    clip: 'page', edge: 'start', scroll: { y: 180 },
    space: { after: 760 }, measureBody: true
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
  { rootId, key, clip, edge, measureBody }: {
    rootId: string;
    key: string;
    clip: OrdinaryScrollCase['clip'];
    edge: OrdinaryScrollCase['edge'];
    measureBody?: boolean;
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

  const bodyBounds = body.getBoundingClientRect();
  const headerHeight = native?.classList.contains('table-scroll-y')
    ? native.querySelector('thead')?.offsetHeight ?? 0 : 0;
  const bodyTop = bodyBounds.top + headerHeight;
  const bounds = clip === 'body' ? bodyBounds : clip === 'ancestor' ? outer?.getBoundingClientRect()
    : undefined;
  const top = clip === 'body' ? bodyTop : bounds?.top ?? 0;
  const bottom = bounds?.bottom ?? window.innerHeight;
  const rowBounds = row.getBoundingClientRect();

  /** Uses the same alignment measurement for the outer region and the unobscured body. */
  function position(clipTop: number, clipBottom: number) {
    const fromTop = rowBounds.top - clipTop;
    const fromBottom = clipBottom - rowBounds.bottom;
    const visible = fromTop >= -1 && fromBottom >= -1;
    const gap = edge === 'start' ? fromTop : edge === 'end' ? fromBottom : (fromTop - fromBottom) / 2;
    return { visible, gap: visible ? Math.round(gap) : null };
  }

  const observation = {
    pageMoved: window.scrollY > 0,
    ancestorMoved: Boolean(outer && outer.scrollTop > 0),
    tableMoved: body.scrollTop > 0,
    ...position(top, bottom)
  };
  return measureBody ? { ...observation, body: position(bodyTop, bodyBounds.bottom) } : observation;
}
