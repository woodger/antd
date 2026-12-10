// Снимает контейнеры, фокус и порядок событий Tour между запросами владельцу.
import type { ElementHandle, Page } from '@playwright/test';
import { settleDismissal } from '../popup/overlay-dismiss-host-driver.ts';

type TourRequestAction = 'close' | 'escape' | 'finish' | 'next' | 'previous' | 'right' | 'left';
type TourRequestHost = 'same' | 'passive' | 'mount' | 'replace';

export interface TourRequestProfile {
  id: string;
  action: TourRequestAction;
  host: TourRequestHost;
  part?: 'panel' | 'layers' | 'mixed';
  keyboardButton?: true;
  commitOn?: 'finish' | 'button';
  sync?: true;
  accept?: 'close' | 'step' | 'unmount';
  unobserved?: true;
  current?: number;
  defaultCurrent?: number;
  defaultOpen?: false;
  sequence?: readonly TourRequestAction[];
}

const dismissActions = ['close', 'escape', 'finish'] as const;
const hostChanges = ['same', 'passive', 'mount', 'replace'] as const;

export const tourRequestProfiles: readonly TourRequestProfile[] = [
  ...dismissActions.flatMap(action => hostChanges.map(host => ({ id: action + '-' + host, action, host }))),
  { id: 'close-panel-only', action: 'close', host: 'passive', part: 'panel', keyboardButton: true },
  { id: 'close-layers-only', action: 'close', host: 'passive', part: 'layers', keyboardButton: true },
  { id: 'escape-mount-panel', action: 'escape', host: 'mount', part: 'panel' },
  { id: 'escape-mount-layers', action: 'escape', host: 'mount', part: 'layers' },
  { id: 'close-mixed', action: 'close', host: 'mount', part: 'mixed', keyboardButton: true },
  {
    id: 'finish-mixed', action: 'finish', host: 'mount', part: 'mixed',
    keyboardButton: true, commitOn: 'finish'
  },
  { id: 'close-sync-replace', action: 'close', host: 'replace', keyboardButton: true, sync: true },
  { id: 'finish-button-owner', action: 'finish', host: 'replace', commitOn: 'button', sync: true },
  { id: 'close-default-false', action: 'close', host: 'passive', defaultOpen: false },
  { id: 'close-unobserved', action: 'close', host: 'passive', unobserved: true },
  { id: 'close-accepted', action: 'close', host: 'replace', accept: 'close' },
  { id: 'escape-unmounted', action: 'escape', host: 'same', accept: 'unmount', sync: true },
  { id: 'next-passive', action: 'next', host: 'passive', current: 1 },
  { id: 'next-mount', action: 'next', host: 'mount', current: 1 },
  { id: 'right-passive', action: 'right', host: 'passive', current: 1 },
  { id: 'right-replace', action: 'right', host: 'replace', current: 1 },
  { id: 'previous-passive', action: 'previous', host: 'passive', current: 1 },
  {
    id: 'step-alternate', action: 'next', host: 'passive', current: 1,
    sequence: ['next', 'previous']
  },
  { id: 'next-default-current', action: 'next', host: 'passive', current: 1, defaultCurrent: 2 },
  {
    id: 'next-button-owner', action: 'next', host: 'replace', current: 1,
    commitOn: 'button', sync: true
  },
  { id: 'right-accepted', action: 'right', host: 'mount', current: 1, accept: 'step' }
];

export const tourRequestIds = {
  fixture: 'tour-request-host-fixture',
  anchor: 'tour-request-anchor',
  first: 'tour-request-first',
  second: 'tour-request-second',
  events: 'tour-request-events'
};

export const tourRequestLayerSelectors = {
  mask: '.ant-tour-mask',
  placeholder: '.ant-tour-target-placeholder',
  panel: '.ant-tour'
};

type TourRequestLayer = keyof typeof tourRequestLayerSelectors;
const draftLabel = 'Tour request draft';
const closeSelector = '.ant-tour-close';
const nextSelector = '.ant-tour-next-btn';
const prevSelector = '.ant-tour-prev-btn';

type TourRequestNodes = Record<TourRequestLayer | 'draft', ElementHandle>;

type TourRequestLayerFrame = { host: string | null; same: boolean; visible: boolean } | null;
type TourRequestEvent = ['close' | 'change', number] | ['finish' | 'button'];

export interface TourRequestFrame {
  layers: Record<TourRequestLayer, TourRequestLayerFrame>;
  title: string | null;
  draft: { value: string; selection: [number | null, number | null]; same: boolean } | null;
  focus: 'draft' | 'close' | 'next' | 'previous' | 'anchor' | 'other';
  firstHost: boolean;
  events: TourRequestEvent[];
}

/** Возвращает последовательность действий, в том числе чередование Next и Previous. */
export function getTourRequestAction(profile: TourRequestProfile, index: number) {
  return profile.sequence?.[index] ?? profile.action;
}

/** Запоминает черновик и узлы трёх смонтированных слоёв перед очередным запросом. */
export async function prepareTourRequest(
  page: Page, action: TourRequestAction, index: number
): Promise<TourRequestNodes> {
  const { mask, panel, placeholder } = tourRequestLayerSelectors;
  const draft = page.getByRole('textbox', { name: draftLabel });
  await draft.fill(index ? 'Edited again' : 'Edited draft');
  await draft.evaluate((field: HTMLInputElement) => field.setSelectionRange(1, 4));

  if (action === 'right' || action === 'left') {
    await page.locator('#' + tourRequestIds.anchor).focus();
  }
  await settleDismissal(page);

  return {
    mask: await page.locator(mask).elementHandle(),
    placeholder: await page.locator(placeholder).elementHandle(),
    panel: await page.locator(panel).filter({ visible: true }).elementHandle(),
    draft: await draft.elementHandle()
  };
}

/** Подставляет следующий хост без изменения входных данных Tour. */
export async function armTourRequestHost(page: Page, profile: TourRequestProfile, second: boolean) {
  const markers = profile.part === 'mixed' ? ['panel']
    : profile.host !== 'passive' ? []
    : profile.part === 'panel' ? ['panel']
    : profile.part === 'layers' ? ['layer'] : ['layer', 'panel'];
  await page.evaluate(({ ids, second, markers }) => {
    const log = document.getElementById(ids.events);
    if (!log) throw new Error('Missing Tour request log');

    log.dataset.second = second ? 'true' : 'false';
    if (!markers.length) return;

    const firstHost = document.getElementById(ids.first);
    const secondHost = document.getElementById(ids.second);
    if (!firstHost || !secondHost) throw new Error('Missing Tour request hosts');

    for (const part of markers) {
      const marker = 'data-tour-request-' + part;
      firstHost.toggleAttribute(marker, !second);
      secondHost.toggleAttribute(marker, second);
    }
  }, { ids: tourRequestIds, second, markers });
  await settleDismissal(page);
}

/** Выполняет реальное клавиатурное или кнопочное действие и ждёт порталы. */
export async function performTourRequest(
  page: Page, action: TourRequestAction, keyboardButton?: true
) {
  if (action === 'escape' || action === 'right' || action === 'left') {
    const key = action === 'escape' ? 'Escape' : action === 'right' ? 'ArrowRight' : 'ArrowLeft';
    await page.keyboard.press(key);
  }
  else {
    const selector = action === 'close' ? closeSelector : action === 'previous'
      ? prevSelector : nextSelector;
    const panel = page.locator(tourRequestLayerSelectors.panel).filter({ visible: true });
    const button = panel.locator(selector);
    if (keyboardButton) await button.press('Enter');
    else await button.click();
  }
  await settleDismissal(page);
}

/** Измеряет каждый слой по исходному узлу и проверяет идентичность, фокус и черновик панели. */
export function readTourRequest(page: Page, nodes: TourRequestNodes): Promise<TourRequestFrame> {
  return page.evaluate(({ ids, selectors, nodes }) => {
    /** Читает адрес и идентичность одного слоя, включая удаление при закрытии. */
    function readLayer(selector: string, original: Node) {
      const node = document.querySelector(selector);
      return node ? {
        host: node.closest('[data-tour-request-host]')?.id ?? null,
        same: node === original,
        visible: node.getClientRects().length > 0
      } : null;
    }

    /** Отличает кнопки Tour, поле и цель подсветки от прочих элементов документа. */
    function readFocus(): TourRequestFrame['focus'] {
      const focus = document.activeElement;
      if (focus === draft && draft) return 'draft';
      if (focus?.closest(selectors.close)) return 'close';
      if (focus?.closest(selectors.next)) return 'next';
      if (focus?.closest(selectors.previous)) return 'previous';
      return focus?.id === ids.anchor ? 'anchor' : 'other';
    }

    const draft = document.querySelector<HTMLInputElement>(selectors.draft);
    const panel = document.querySelector(selectors.panel);
    const title = panel?.querySelector('.ant-tour-title')?.textContent ?? null;
    const events = document.getElementById(ids.events)?.textContent ?? '[]';
    return {
      layers: {
        mask: readLayer(selectors.mask, nodes.mask),
        placeholder: readLayer(selectors.placeholder, nodes.placeholder),
        panel: readLayer(selectors.panel, nodes.panel)
      },
      title,
      draft: draft ? {
        value: draft.value, selection: [draft.selectionStart, draft.selectionEnd], same: draft === nodes.draft
      } : null,
      focus: readFocus(),
      firstHost: Boolean(document.getElementById(ids.first)),
      events: JSON.parse(events) as TourRequestEvent[]
    };
  }, {
    ids: tourRequestIds, nodes,
    selectors: {
      ...tourRequestLayerSelectors,
      draft: '[aria-label="' + draftLabel + '"]',
      close: closeSelector,
      next: nextSelector,
      previous: prevSelector
    }
  });
}

/** Освобождает исходные узлы после проверки сохранения DOM или его удаления. */
export async function releaseTourRequestNodes(nodes: TourRequestNodes) {
  for (const node of Object.values(nodes)) await node.dispose();
}
