// Сравнивает контейнер, содержимое и фокус подсказки усечённого текста при запросах видимости.
import type { ElementHandle, Page } from '@playwright/test';
import { settleDismissal } from '../popup/overlay-dismiss-host-driver.ts';

type EllipsisRequestAction = 'escape' | 'trigger' | 'outside' | 'leave' | 'focus' | 'open-click';
type EllipsisRequestHost = 'same' | 'passive' | 'mount' | 'replace';

interface EllipsisRequestProfile {
  id: string;
  action: EllipsisRequestAction;
  host: EllipsisRequestHost;
  via?: 'provider' | 'tooltip';
  sync?: true;
  accept?: 'close' | 'unmount';
  phase?: 'opened' | 'force' | 'retained' | 'lazy';
}

const actions = ['escape', 'trigger', 'outside', 'leave'] as const;
const hostModes = ['same', 'passive', 'mount', 'replace'] as const;

export const ellipsisRequestProfiles: readonly EllipsisRequestProfile[] = [
  ...actions.flatMap(action => hostModes.map(host => ({ id: action + '-' + host, action, host }))),
  { id: 'outside-provider-sync', action: 'outside', host: 'replace', via: 'provider', sync: true },
  { id: 'trigger-tooltip-container', action: 'trigger', host: 'replace', via: 'tooltip' },
  { id: 'trigger-accepted', action: 'trigger', host: 'replace', accept: 'close', sync: true },
  { id: 'outside-unmounts', action: 'outside', host: 'replace', accept: 'unmount', sync: true },
  { id: 'trigger-after-opening', action: 'trigger', host: 'passive', phase: 'opened' },
  { id: 'escape-after-opening', action: 'escape', host: 'passive', phase: 'opened' },
  { id: 'outside-after-opening', action: 'outside', host: 'passive', phase: 'opened', via: 'provider' },
  { id: 'focus-forced-same', action: 'focus', host: 'same', phase: 'force' },
  { id: 'focus-forced-passive', action: 'focus', host: 'passive', phase: 'force' },
  { id: 'focus-forced-mount', action: 'focus', host: 'mount', phase: 'force' },
  { id: 'focus-forced-replace', action: 'focus', host: 'replace', phase: 'force', sync: true },
  { id: 'click-forced-replace', action: 'open-click', host: 'replace', phase: 'force', sync: true },
  { id: 'focus-retained-passive', action: 'focus', host: 'passive', phase: 'retained' },
  { id: 'focus-retained-mount', action: 'focus', host: 'mount', phase: 'retained' },
  { id: 'focus-retained-replace', action: 'focus', host: 'replace', phase: 'retained', sync: true },
  { id: 'focus-never-opened', action: 'focus', host: 'mount', phase: 'lazy' }
];

export const ellipsisRequestIds = {
  trigger: 'ellipsis-request-trigger',
  outside: 'ellipsis-request-outside',
  first: 'ellipsis-request-first',
  second: 'ellipsis-request-second',
  log: 'ellipsis-request-log',
  open: 'ellipsis-request-open',
  resolvedHost: 'ellipsis-request-resolved-host'
};
export const ellipsisRequestDraftName = 'Ellipsis tooltip draft';
export const ellipsisRequestPanelClass = 'ellipsis-request-panel';

interface EllipsisRequestNodes {
  trigger: ElementHandle;
  panel: ElementHandle | null;
  draft: ElementHandle | null;
}

interface EllipsisRequestFrame {
  panel: {
    host: string | null;
    visible: boolean;
    same: boolean;
    value: string;
    selection: [number | null, number | null];
    sameDraft: boolean;
  } | null;
  trigger: boolean;
  focus: 'trigger' | 'draft' | 'outside' | 'other';
  firstHost: boolean;
  events: boolean[];
}

/** Определяет ожидаемое направление запроса для этого действия. */
export function requestsEllipsisOpen(action: EllipsisRequestAction) {
  return action === 'focus' || action === 'open-click';
}

/** Готовит измерение CSS-усечения и начальную видимость подсказки. */
export async function openEllipsisRequest(page: Page, profile: EllipsisRequestProfile) {
  await page.locator('#' + ellipsisRequestIds.trigger).hover();
  const panel = page.locator('.' + ellipsisRequestPanelClass);
  const control = page.locator('#' + ellipsisRequestIds.open);

  if (profile.phase === 'opened') {
    await control.evaluate((button: HTMLButtonElement) => button.click());
  }
  if (profile.phase === 'retained') {
    await panel.waitFor();
    await control.evaluate((button: HTMLButtonElement) => button.click());
    await panel.waitFor({ state: 'hidden' });
  }
  else if (profile.phase === 'force') {
    await panel.locator('input').waitFor({ state: 'attached' });
  }
  else if (profile.phase !== 'lazy') {
    await panel.waitFor();
  }
  await settleDismissal(page);
}

/** Готовит фокус и черновик для очередного действия и запоминает узлы. */
export async function captureEllipsisRequestNodes(
  page: Page,
  profile: EllipsisRequestProfile,
  index: number
): Promise<EllipsisRequestNodes> {
  const trigger = page.locator('#' + ellipsisRequestIds.trigger);
  const hidden = requestsEllipsisOpen(profile.action);
  if (hidden) {
    await page.locator('#' + ellipsisRequestIds.outside).focus();
    await settleDismissal(page);
  }
  else if (profile.action === 'leave') {
    await trigger.hover();
    await settleDismissal(page);
    await settleDismissal(page);
  }

  const panel = page.locator('.' + ellipsisRequestPanelClass);
  const draft = panel.locator('input[aria-label="' + ellipsisRequestDraftName + '"]');
  const value = index === 0 ? 'Edited draft' : 'Another draft';
  if (!hidden) await draft.fill(value);

  const hasDraft = await draft.count() > 0;
  const field = hasDraft ? await draft.elementHandle() : null;
  if (field) {
    await field.evaluate((node, { value, hidden }) => {
      if (!(node instanceof HTMLInputElement)) throw new Error('Missing ellipsis draft input');
      if (hidden) node.value = value;
      node.setSelectionRange(1, 5);
    }, { value, hidden });
  }
  return {
    trigger: await trigger.elementHandle(),
    panel: field ? await panel.elementHandle() : null,
    draft: field
  };
}

/** Задаёт следующий хост через обновление владельца или пассивную DOM-метку. */
export async function armEllipsisRequest(page: Page, profile: EllipsisRequestProfile, index: number) {
  await page.evaluate(({ ids, host, second }) => {
    const log = document.getElementById(ids.log);
    if (!log) throw new Error('Missing ellipsis request log');
    log.dataset.second = second ? 'yes' : 'no';
    if (host === 'passive') {
      document.getElementById(ids.first)?.toggleAttribute('data-ellipsis-request-target', !second);
      document.getElementById(ids.second)?.toggleAttribute('data-ellipsis-request-target', second);
    }
  }, { ids: ellipsisRequestIds, host: profile.host, second: index === 0 });
  await settleDismissal(page);
}

/** Вызывает то же физическое действие в обеих реализациях. */
export async function performEllipsisRequest(
  page: Page,
  action: EllipsisRequestAction,
  previousEvents: number
) {
  const trigger = page.locator('#' + ellipsisRequestIds.trigger);
  const outside = page.locator('#' + ellipsisRequestIds.outside);
  if (action === 'escape') {
    await page.keyboard.press('Escape');
  }
  else if (action === 'outside') {
    await outside.click();
  }
  else if (action === 'trigger' || action === 'open-click') {
    await trigger.click();
  }
  else if (action === 'focus') {
    await trigger.focus();
  }
  else {
    await outside.hover();
    await page.waitForFunction(({ log, count }) => {
      const events = document.getElementById(log)?.textContent ?? '[]';
      return JSON.parse(events).length > count;
    }, { log: ellipsisRequestIds.log, count: previousEvents });
  }
  await settleDismissal(page);
}

/** Считывает состояние видимого или сохранённого скрытого содержимого подсказки. */
export function readEllipsisRequest(
  page: Page,
  nodes: EllipsisRequestNodes
): Promise<EllipsisRequestFrame> {
  return page.evaluate(({ ids, panelClass, draftName, nodes }) => {
    const trigger = document.getElementById(ids.trigger);
    const panel = document.querySelector('.' + panelClass);
    const draft = panel?.querySelector<HTMLInputElement>('input[aria-label="' + draftName + '"]');
    const active = document.activeElement;
    const events = document.getElementById(ids.log)?.textContent ?? '[]';

    return {
      panel: panel && draft ? {
        host: panel.closest('[data-ellipsis-request-host]')?.id ?? null,
        visible: panel.getClientRects().length > 0,
        same: panel === nodes.panel,
        value: draft.value,
        selection: [draft.selectionStart, draft.selectionEnd],
        sameDraft: draft === nodes.draft
      } : null,
      trigger: !!trigger && trigger === nodes.trigger,
      focus: active === trigger && trigger ? 'trigger' : active === draft && draft ? 'draft'
        : active?.id === ids.outside ? 'outside' : 'other',
      firstHost: Boolean(document.getElementById(ids.first)),
      events: JSON.parse(events) as boolean[]
    };
  }, { ids: ellipsisRequestIds, panelClass: ellipsisRequestPanelClass,
    draftName: ellipsisRequestDraftName, nodes });
}

/** Освобождает набор сохранённых узлов после проверок их состояния и идентичности. */
export async function releaseEllipsisRequestNodes(nodes: EllipsisRequestNodes) {
  for (const node of Object.values(nodes)) await node?.dispose();
}
