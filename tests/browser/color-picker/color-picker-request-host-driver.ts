// Снимает размещение, фокус и события палитры вокруг запросов владельцу.
import type { ElementHandle, Page } from '@playwright/test';
import { settleDismissal } from '../popup/overlay-dismiss-host-driver.ts';

type PaletteRequestAction = 'trigger' | 'outside' | 'escape' | 'leave' | 'enter' | 'format';
type PaletteRequestHost = 'same' | 'passive' | 'mount' | 'replace';

export interface PaletteRequestProfile {
  id: string;
  action: PaletteRequestAction;
  host: PaletteRequestHost;
  provider?: true;
  sync?: true;
  phase?: 'accepted-open' | 'retained-closed' | 'never-opened';
  moveHostOnRepeat?: true;
  defaultFormat?: 'rgb';
  accept?: 'visibility' | 'format' | 'unmount';
}

const dismissActions = ['trigger', 'outside', 'escape'] as const;
const hosts = ['same', 'passive', 'mount', 'replace'] as const;

export const paletteRequestProfiles: readonly PaletteRequestProfile[] = [
  ...dismissActions.flatMap(action => hosts.map(host => ({ id: action + '-' + host, action, host }))),
  { id: 'outside-provider-sync', action: 'outside', host: 'replace', provider: true, sync: true },
  ...hosts.map(host => ({ id: 'leave-' + host, action: 'leave' as const, host })),
  { id: 'leave-provider-sync', action: 'leave', host: 'replace', provider: true, sync: true },
  ...hosts.map(host => ({ id: 'format-' + host, action: 'format' as const, host })),
  { id: 'format-provider-sync', action: 'format', host: 'replace', provider: true, sync: true },
  { id: 'format-default-rgb', action: 'format', host: 'passive', defaultFormat: 'rgb' },
  { id: 'trigger-after-opening', action: 'trigger', host: 'passive', phase: 'accepted-open' },
  { id: 'escape-after-opening', action: 'escape', host: 'passive', phase: 'accepted-open' },
  { id: 'enter-passive', action: 'enter', host: 'passive' },
  { id: 'enter-same', action: 'enter', host: 'same' },
  { id: 'retained-opening-passive', action: 'trigger', host: 'passive', phase: 'retained-closed' },
  {
    id: 'retained-repeat-opening',
    action: 'trigger',
    host: 'passive',
    phase: 'retained-closed',
    moveHostOnRepeat: true
  },
  { id: 'retained-opening-mount', action: 'trigger', host: 'mount', phase: 'retained-closed' },
  { id: 'unvisited-opening', action: 'trigger', host: 'passive', phase: 'never-opened' },
  { id: 'trigger-accepted', action: 'trigger', host: 'replace', accept: 'visibility' },
  { id: 'format-accepted', action: 'format', host: 'replace', accept: 'format' },
  { id: 'outside-unmounted', action: 'outside', host: 'same', accept: 'unmount', sync: true }
];

export const paletteRequestIds = {
  fixture: 'palette-request-host-fixture',
  trigger: 'palette-request-trigger',
  outside: 'palette-request-outside',
  toggle: 'palette-request-toggle',
  first: 'palette-request-first',
  second: 'palette-request-second',
  events: 'palette-request-events',
  lookedUp: 'palette-request-looked-up'
};

const panelSelector = '.ant-color-picker.ant-popover';
const formatSelector = '.ant-color-picker-format-select';
export const paletteRequestDraftLabel = 'Palette request draft';

interface PaletteRequestNodes {
  panel: ElementHandle | null;
  draft: ElementHandle | null;
  trigger: ElementHandle;
}

type PaletteRequestEvent = boolean | 'hex' | 'rgb' | 'hsb';

export interface PaletteRequestFrame {
  panel: { host: string | null; visible: boolean; same: boolean } | null;
  draft: { value: string; selection: [number | null, number | null]; same: boolean } | null;
  format: 'hex' | 'rgb' | 'hsb' | null;
  focus: 'draft' | 'trigger' | 'outside' | 'format' | 'other';
  sameTrigger: boolean;
  firstHost: boolean;
  lookedUp: boolean;
  events: PaletteRequestEvent[];
}

/** Задаёт управляемую историю открытия перед первой пользовательской попыткой. */
export async function preparePaletteRequest(page: Page, profile: PaletteRequestProfile) {
  await page.locator('#' + paletteRequestIds.trigger).waitFor({ state: 'visible' });
  const panel = page.locator(panelSelector);

  if (profile.phase === 'accepted-open') {
    await page.locator('#' + paletteRequestIds.toggle).evaluate((button: HTMLButtonElement) => {
      button.click();
    });
  }
  if (profile.phase !== 'never-opened') await panel.waitFor({ state: 'visible' });
  await settleDismissal(page);

  if (profile.phase === 'retained-closed') {
    await page.locator('#' + paletteRequestIds.toggle).evaluate((button: HTMLButtonElement) => {
      button.click();
    });
    await panel.waitFor({ state: 'hidden' });
    await settleDismissal(page);
  }
}

/** Готовит поле и вложенный Select, затем запоминает идентичность готовых узлов. */
export async function capturePaletteRequestNodes(
  page: Page, profile: PaletteRequestProfile, index: number
): Promise<PaletteRequestNodes> {
  const trigger = page.locator('#' + paletteRequestIds.trigger);
  if (profile.action === 'leave') {
    await trigger.hover();
    await settleDismissal(page);
    await settleDismissal(page);
  }

  const panel = page.locator(panelSelector);
  const draft = panel.getByRole('textbox', { name: paletteRequestDraftLabel, includeHidden: true });
  if (await panel.filter({ visible: true }).count()) {
    await draft.fill(index ? 'Edited again' : 'Edited draft');
    await draft.evaluate((field: HTMLInputElement) => field.setSelectionRange(1, 4));
  }
  if (profile.action === 'format') {
    await panel.locator(formatSelector).click();
    await paletteRgbOption(page).waitFor({ state: 'visible' });
    await settleDismissal(page);
  }

  const populated = await draft.count() > 0;
  return {
    panel: populated ? await panel.elementHandle() : null,
    draft: populated ? await draft.elementHandle() : null,
    trigger: await trigger.elementHandle()
  };
}

/** Переносит пассивную метку без обновления владельца либо назначает его следующий хост. */
export async function armPaletteRequest(page: Page, profile: PaletteRequestProfile, index: number) {
  const second = profile.moveHostOnRepeat ? index === 1 : index === 0;
  await page.evaluate(({ ids, second, host }) => {
    const log = document.getElementById(ids.events);
    if (!log) throw new Error('Missing ColorPicker request log');
    log.dataset.second = second ? 'true' : 'false';
    if (host !== 'passive') return;

    const firstHost = document.getElementById(ids.first);
    const secondHost = document.getElementById(ids.second);
    if (!firstHost || !secondHost) throw new Error('Missing ColorPicker request hosts');

    firstHost.toggleAttribute('data-palette-request-target', !second);
    secondHost.toggleAttribute('data-palette-request-target', second);
  }, { ids: paletteRequestIds, second, host: profile.host });
  await settleDismissal(page);
}

/** Выбирает физическую строку RGB в исходном или нативном меню форматов. */
function paletteRgbOption(page: Page) {
  return page.locator('.ant-select-item-option:visible,[data-ant-select-item]:visible')
    .filter({ hasText: /^RGB$/ });
}

/** Выполняет действие, включая запланированный запрос после ухода указателя. */
export async function performPaletteRequest(
  page: Page, action: PaletteRequestAction, previousEvents: number
) {
  const trigger = page.locator('#' + paletteRequestIds.trigger);
  const outside = page.locator('#' + paletteRequestIds.outside);
  if (action === 'escape') {
    await page.keyboard.press('Escape');
  }
  else if (action === 'trigger') {
    await trigger.click();
  }
  else if (action === 'outside') {
    await outside.click();
  }
  else if (action === 'leave') {
    await outside.hover();
    await page.waitForFunction(({ id, count }) => {
      const log = document.getElementById(id)?.textContent ?? '[]';
      return JSON.parse(log).length > count;
    }, { id: paletteRequestIds.events, count: previousEvents });
  }
  else if (action === 'enter') {
    await trigger.hover();
  }
  else {
    await paletteRgbOption(page).click();
  }
  await settleDismissal(page);
}

/** Сравнивает содержимое и хост независимо от пустой нативной оболочки до открытия. */
export function readPaletteRequest(
  page: Page, nodes: PaletteRequestNodes
): Promise<PaletteRequestFrame> {
  return page.evaluate(({ ids, selectors, nodes }) => {
    const draft = document.querySelector<HTMLInputElement>(selectors.draft);
    const panel = draft?.closest(selectors.panel);
    const trigger = document.getElementById(ids.trigger);
    const format = (['hex', 'rgb', 'hsb'] as const).find(name =>
      panel?.querySelector('.ant-color-picker-' + name + '-input'));
    const active = document.activeElement;
    const focus = active === draft ? 'draft' : active === trigger ? 'trigger'
      : active?.id === ids.outside ? 'outside' : active?.closest(selectors.format)
        ? 'format' : 'other';
    const events = document.getElementById(ids.events)?.textContent ?? '[]';

    return {
      panel: panel ? {
        host: panel.closest('[data-palette-request-host]')?.id ?? null,
        visible: panel.getClientRects().length > 0,
        same: panel === nodes.panel
      } : null,
      draft: draft ? {
        value: draft.value, selection: [draft.selectionStart, draft.selectionEnd],
        same: draft === nodes.draft
      } : null,
      format: format ?? null,
      focus,
      sameTrigger: !!trigger && trigger === nodes.trigger,
      firstHost: Boolean(document.getElementById(ids.first)),
      lookedUp: document.getElementById(ids.lookedUp)?.textContent === 'true',
      events: JSON.parse(events) as PaletteRequestEvent[]
    };
  }, {
    ids: paletteRequestIds, nodes,
    selectors: {
      panel: panelSelector, draft: '[aria-label="' + paletteRequestDraftLabel + '"]',
      format: formatSelector
    }
  });
}

/** Освобождает исходные узлы после проверки сохранения DOM или размонтирования. */
export async function releasePaletteRequestNodes(nodes: PaletteRequestNodes) {
  await nodes.trigger.dispose();
  await nodes.draft?.dispose();
  await nodes.panel?.dispose();
}
