// Подготавливает повторный вызов контекстного меню и читает его размещение и состояние.
import type { ElementHandle, Locator, Page } from '@playwright/test';

export interface PointContainerProfile {
  id: string;
  family: 'Dropdown' | 'Tooltip' | 'Popover' | 'Popconfirm';
  point?: boolean;
  samePoint?: boolean;
  provider?: boolean;
  destination?: 'added' | 'replaced' | 'shadow';
  draft?: boolean;
}

export const pointContainerProfiles: readonly PointContainerProfile[] = [
  { id: 'dropdown-same-point', family: 'Dropdown', samePoint: true },
  { id: 'dropdown-new-point', family: 'Dropdown' },
  { id: 'dropdown-anchor', family: 'Dropdown', provider: true, point: false },
  { id: 'tooltip-same-point', family: 'Tooltip', point: true, samePoint: true },
  { id: 'tooltip-new-point', family: 'Tooltip', point: true },
  { id: 'tooltip-anchor', family: 'Tooltip', provider: true, point: false },
  { id: 'popover-same-point', family: 'Popover', point: true, samePoint: true },
  { id: 'popover-new-point', family: 'Popover', point: true },
  { id: 'popover-anchor', family: 'Popover', provider: true, point: false },
  { id: 'popconfirm-same-point', family: 'Popconfirm', point: true, samePoint: true },
  { id: 'popconfirm-new-point', family: 'Popconfirm', point: true },
  { id: 'popconfirm-anchor', family: 'Popconfirm', provider: true, point: false },
  { id: 'dropdown-owner-replacement', family: 'Dropdown', provider: true, destination: 'replaced', draft: true },
  { id: 'popover-owner-mount', family: 'Popover', point: true, destination: 'added', draft: true },
  { id: 'dropdown-shadow-scroll', family: 'Dropdown', provider: true, destination: 'shadow' }
];

interface PointNodes {
  panel: ElementHandle<HTMLElement | SVGElement>;
  draft: ElementHandle<HTMLElement | SVGElement> | null;
}

const firstPoint = { x: 24, y: 31 };
const nextPoint = { x: 191, y: 11 };

/** Дожидается размещения поверхности и отложенных уведомлений текущего кадра. */
export function settlePointContainer(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
  });
}

/** Вызывает contextmenu на триггере подлинным нажатием в указанной точке. */
export async function openPointContainer(page: Page, first: boolean, profile: PointContainerProfile) {
  const position = first || profile.samePoint ? firstPoint : nextPoint;
  await page.locator('#point-container-trigger').click({ button: 'right', position });
  await settlePointContainer(page);
}

/** Готовит содержимое, чтобы при переносе можно было проверить DOM, фокус и выделение. */
export async function preparePointNodes(panel: Locator, profile: PointContainerProfile): Promise<PointNodes> {
  const original = await panel.elementHandle();
  if (!profile.draft) return { panel: original, draft: null };

  const input = panel.getByRole('textbox', { name: 'Context draft' });
  await input.fill('Edited context draft');
  await input.evaluate((node: HTMLInputElement) => { node.setSelectionRange(2, 7); });
  const draft = await input.elementHandle();
  return { panel: original, draft };
}

/** Подготавливает цель через DOM или поручает её монтаж следующему contextmenu. */
export async function preparePointDestination(page: Page, profile: PointContainerProfile, move: boolean) {
  if (move) {
    await page.evaluate(destination => {
      const root = document.getElementById('popup-point-container-fixture');
      if (!root) throw new Error('Missing point container fixture');
      if (destination === 'replaced' || destination === 'added') {
        root.setAttribute('data-mount-on-context', '');
        return;
      }

      const first = document.getElementById('point-host-one');
      const second = document.getElementById('point-host-two');
      if (!first || !second) throw new Error('Missing point container hosts');
      let target = second;
      if (destination === 'shadow') {
        const owner = document.getElementById('point-shadow-owner');
        if (!owner) throw new Error('Missing shadow host for the point popup');
        const shadow = owner.attachShadow({ mode: 'open' });
        for (const style of document.querySelectorAll('head style')) shadow.append(style.cloneNode(true));
        const clone = second.cloneNode(true);
        if (!(clone instanceof HTMLElement)) throw new Error('Missing shadow scroll container');
        clone.id = 'point-host-shadow';
        shadow.append(clone);
        target = clone;
      }
      first.removeAttribute('data-point-target');
      target.setAttribute('data-point-target', '');
    }, profile.destination);
  }

  const box = await page.locator('#point-container-trigger').boundingBox();
  if (!box) throw new Error('Missing point container trigger');
  await page.mouse.move(box.x + 80, box.y + 12);
  await settlePointContainer(page);
}

/** Проверяет доставку настоящей прокрутки владельца, включая контейнер внутри ShadowRoot. */
export async function scrollPointDestination(page: Page, selector: string) {
  await page.locator(selector).evaluate(node => new Promise<void>(resolve => {
    node.addEventListener('scroll', () => resolve(), { once: true });
    node.scrollTop = 17;
  }));
  await settlePointContainer(page);
}

/** Читает уведомления отдельно, когда закрытая панель уже снята с экрана. */
export function readPointEvents(page: Page) {
  return page.locator('#point-container-events').evaluate(node => JSON.parse(node.textContent || '[]'));
}

/** Читает координаты относительно триггера, тождество DOM и состояние редактируемого поля. */
export function readPointContainer(panel: Locator, previous: PointNodes) {
  return panel.evaluate((node, previous) => {
    const doc = node.ownerDocument;
    const trigger = doc.getElementById('point-container-trigger');
    if (!trigger) throw new Error('Missing point container trigger');

    const anchor = trigger.getBoundingClientRect();
    const popup = node.getBoundingClientRect();
    const input = node.querySelector<HTMLInputElement>('[data-context-draft]');
    const root = input?.getRootNode();
    const active = root instanceof ShadowRoot ? root.activeElement : doc.activeElement;
    const output = doc.getElementById('point-container-events')?.textContent;
    // Геометрия сопоставляется с точностью до десятой доли пикселя.
    const round = (value: number) => Math.round(value * 10) / 10;

    return {
      host: node.closest('[data-point-host]')?.id ?? null,
      shadow: node.getRootNode() instanceof ShadowRoot,
      samePanel: node === previous.panel,
      position: [round(popup.left - anchor.left), round(popup.top - anchor.top)],
      events: JSON.parse(output || '[]'),
      draft: input ? {
        same: input === previous.draft,
        value: input.value,
        selection: [input.selectionStart, input.selectionEnd],
        focused: input === active
      } : null
    };
  }, previous);
}
