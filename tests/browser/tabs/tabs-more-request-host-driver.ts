// Снимает состояние портала Tabs More вокруг запросов видимости и обновлений владельца.
import type { ElementHandle, Page } from '@playwright/test';
import { settleDismissal } from '../popup/overlay-dismiss-host-driver.ts';

type Action = 'escape' | 'trigger' | 'outside' | 'focus' | 'overlay';
type HostChange = 'same' | 'passive' | 'mount' | 'replace';

export interface TabsMoreRequestProfile {
  id: string;
  action: Action;
  host: HostChange;
  container?: 'tabs' | 'provider';
  initialOpen?: false;
  closeFirst?: true;
  forceRender?: true;
  mask?: true;
  sync?: true;
  updateOnClick?: true;
  accept?: 'visibility' | 'unmount';
  attempts?: 4;
  sequence?: Action[];
  contentClick?: 'record' | 'owner' | 'child' | 'unobserved';
}

type RequestEvent = boolean | 'click' | 'overlay' | 'content';

interface TabsMoreRequestNodes {
  button: ElementHandle;
  panel: ElementHandle | null;
  mask: ElementHandle | null;
}

interface TabsMorePanelFrame {
  host: string | null;
  same: boolean;
  visible: boolean;
  draft: string;
}

export interface TabsMoreRequestFrame {
  panels: TabsMorePanelFrame[];
  masks: { host: string | null; same: boolean; visible: boolean }[];
  sameButton: boolean;
  focus: 'trigger' | 'outside' | 'other';
  firstHost: boolean;
  events: RequestEvent[];
}

const actions: Action[] = ['escape', 'trigger', 'outside'];
const hosts: HostChange[] = ['same', 'passive', 'mount', 'replace'];

export const tabsMoreRequestProfiles: TabsMoreRequestProfile[] = [
  ...actions.flatMap(action => hosts.map(host => ({
    id: action + '-' + host, action, host,
    ...(action === 'escape' && host === 'passive' ? { attempts: 4 as const } : {})
  }))),
  {
    id: 'escape-provider-mask', action: 'escape', host: 'replace',
    container: 'provider', mask: true, sync: true
  },
  { id: 'outside-tabs-container', action: 'outside', host: 'mount', container: 'tabs' },
  { id: 'trigger-click-owner', action: 'trigger', host: 'mount', updateOnClick: true, sync: true },
  {
    id: 'trigger-open-passive', action: 'trigger', host: 'passive',
    initialOpen: false, forceRender: true
  },
  {
    id: 'trigger-open-owner', action: 'trigger', host: 'replace',
    initialOpen: false, forceRender: true, sync: true
  },
  {
    id: 'focus-open-passive', action: 'focus', host: 'passive',
    initialOpen: false, forceRender: true, attempts: 4
  },
  { id: 'trigger-open-retained', action: 'trigger', host: 'passive', closeFirst: true },
  { id: 'trigger-open-lazy', action: 'trigger', host: 'passive', initialOpen: false },
  { id: 'outside-accept', action: 'outside', host: 'same', accept: 'visibility' },
  { id: 'trigger-unmount', action: 'trigger', host: 'same', accept: 'unmount', sync: true },
  {
    id: 'overlay-observed-passive', action: 'overlay', host: 'passive',
    contentClick: 'record', attempts: 4
  },
  {
    id: 'overlay-unobserved-passive', action: 'overlay', host: 'passive',
    contentClick: 'unobserved', attempts: 4
  },
  {
    id: 'overlay-owner-replace', action: 'overlay', host: 'replace',
    contentClick: 'owner', sync: true, attempts: 4
  },
  {
    id: 'overlay-child-owner', action: 'overlay', host: 'mount',
    contentClick: 'child', sync: true
  },
  {
    id: 'overlay-then-trigger', action: 'overlay', host: 'passive',
    contentClick: 'record', sequence: ['overlay', 'trigger', 'trigger', 'trigger']
  },
  {
    id: 'trigger-then-overlay', action: 'trigger', host: 'passive',
    contentClick: 'record', sequence: ['trigger', 'overlay', 'trigger', 'trigger']
  }
];

export const tabsMoreRequestIds = {
  fixture: 'tabs-more-request-host-fixture',
  outside: 'more-request-outside',
  close: 'more-request-close',
  inside: 'more-request-inside',
  first: 'more-request-first',
  second: 'more-request-second',
  events: 'more-request-events'
};

const css = {
  button: '.ant-tabs-nav-more',
  panel: '.ant-tabs-dropdown',
  mask: '.ant-tabs-dropdown-mask',
  draft: '[aria-label="More request draft"]',
  host: '[data-more-request-host]'
};

/** Находит исходное меню и фокусирует кнопку перед первым запросом. */
export async function prepareTabsMoreRequest(page: Page, profile: TabsMoreRequestProfile) {
  const selector = profile.action === 'focus' ? '#' + tabsMoreRequestIds.outside : css.button;
  await page.locator(selector).focus();

  if (profile.initialOpen !== false || profile.forceRender) {
    const draft = page.locator(css.panel).locator(css.draft);
    await draft.waitFor({ state: profile.initialOpen === false ? 'attached' : 'visible' });
  }
  if (profile.closeFirst) {
    await page.locator('#' + tabsMoreRequestIds.close).evaluate((button: HTMLButtonElement) => {
      button.click();
    });
    await page.locator(css.panel).locator(css.draft).waitFor({ state: 'hidden' });
  }
  await settleDismissal(page);
}

/** Меняет черновик и запоминает узлы, существующие перед текущим запросом. */
export async function captureTabsMoreRequestNodes(
  page: Page, profile: TabsMoreRequestProfile, value: string
) {
  if (profile.action === 'focus') await page.locator('#' + tabsMoreRequestIds.outside).focus();
  const button = await page.locator(css.button).elementHandle();
  const panel = page.locator(css.panel).filter({ has: page.locator(css.draft) });
  const mask = page.locator(css.mask);
  const panelNode = await panel.count() ? await panel.elementHandle() : null;
  const maskNode = await mask.count() ? await mask.elementHandle() : null;
  if (panelNode) {
    await panel.locator(css.draft).evaluate((input, value) => {
      if (!(input instanceof HTMLInputElement)) throw new Error('Missing Tabs More draft input');
      input.value = value;
    }, value);
  }

  return { button, panel: panelNode, mask: maskNode };
}

/** Подготавливает следующую цель без перерисовки Tabs. */
export async function armTabsMoreRequestHost(
  page: Page, profile: TabsMoreRequestProfile, second: boolean
) {
  await page.evaluate(({ ids, second, host }) => {
    const events = document.getElementById(ids.events);
    if (!events) throw new Error('Missing Tabs More event log');

    events.dataset.requestHost = second ? ids.second : ids.first;
    if (host !== 'passive') return;

    const firstHost = document.getElementById(ids.first);
    const secondHost = document.getElementById(ids.second);
    if (!firstHost || !secondHost) throw new Error('Missing Tabs More portal hosts');

    firstHost.toggleAttribute('data-more-request-target', !second);
    secondHost.toggleAttribute('data-more-request-target', second);
  }, { ids: tabsMoreRequestIds, second, host: profile.host });
  await settleDismissal(page);
}

/** Запускает пользовательское действие и ждёт завершения рендера и позиционирования. */
export async function performTabsMoreRequest(page: Page, action: Action) {
  if (action === 'escape') {
    await page.keyboard.press('Escape');
  }
  else if (action === 'trigger') {
    await page.locator(css.button).click();
  }
  else if (action === 'focus') {
    await page.locator(css.button).focus();
  }
  else if (action === 'overlay') {
    await page.locator('#' + tabsMoreRequestIds.inside).evaluate((button: HTMLButtonElement) => {
      button.click();
    });
  }
  else {
    await page.locator('#' + tabsMoreRequestIds.outside).click();
  }
  await settleDismissal(page);
}

/** Учитывает скрытое подготовленное содержимое и проверяет идентичность живых DOM-узлов. */
export function readTabsMoreRequest(
  page: Page, nodes: TabsMoreRequestNodes
): Promise<TabsMoreRequestFrame> {
  return page.evaluate(({ css, ids, nodes }) => {
    const button = document.querySelector(css.button);
    const outside = document.getElementById(ids.outside);
    const focus = document.activeElement;
    const events = document.getElementById(ids.events)?.textContent ?? '[]';

    /** Проверяет, что узел участвует в раскладке и не скрыт CSS. */
    function isVisible(node: Element) {
      return node.getClientRects().length > 0 && getComputedStyle(node).visibility === 'visible';
    }

    const panels = [...document.querySelectorAll(css.panel)].flatMap(panel => {
      const draft = panel.querySelector<HTMLInputElement>(css.draft);
      if (!draft) return [];

      return {
        host: panel.closest(css.host)?.id ?? null,
        same: panel === nodes.panel,
        visible: isVisible(panel),
        draft: draft.value
      };
    });
    const masks = [...document.querySelectorAll(css.mask)].map(mask => ({
      host: mask.closest(css.host)?.id ?? null,
      same: mask === nodes.mask,
      visible: isVisible(mask)
    }));

    return {
      panels, masks, sameButton: button === nodes.button,
      focus: button === focus ? 'trigger' : outside === focus ? 'outside' : 'other',
      firstHost: Boolean(document.getElementById(ids.first)),
      events: JSON.parse(events) as RequestEvent[]
    };
  }, { css, ids: tabsMoreRequestIds, nodes });
}

/** Освобождает ссылки на узлы, включая снятые с DOM старую панель и маску. */
export async function releaseTabsMoreRequestNodes(nodes: TabsMoreRequestNodes) {
  await nodes.button.dispose();
  await nodes.panel?.dispose();
  await nodes.mask?.dispose();
}
