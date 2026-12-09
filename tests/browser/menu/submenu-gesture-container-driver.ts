// Выполняет жесты на открытом подменю и наблюдает границу его портала.
import type { ElementHandle, Locator, Page } from '@playwright/test';

export interface SubmenuGestureProfile {
  id: string;
  action: 'enter' | 'leave' | 'focus' | 'sibling-focus' | 'click' | 'program' | 'keyboard' | 'child';
  trigger?: 'click';
  mode?: 'horizontal';
  prepare?: 'hover' | 'return' | 'focus' | 'hover-focus';
  owner?: 'enter' | 'click';
  provider?: boolean;
}

export const submenuGestureProfiles: readonly SubmenuGestureProfile[] = [
  { id: 'hover-return', action: 'enter', prepare: 'return' },
  { id: 'click-mode-hover', action: 'enter', trigger: 'click', provider: true },
  { id: 'horizontal-leave', action: 'leave', prepare: 'hover', mode: 'horizontal' },
  { id: 'click-mode-leave', action: 'leave', prepare: 'hover', trigger: 'click' },
  { id: 'title-focus', action: 'focus', trigger: 'click' },
  { id: 'sibling-focus', action: 'sibling-focus', prepare: 'focus' },
  { id: 'rejected-close', action: 'click', prepare: 'hover-focus', trigger: 'click' },
  { id: 'programmatic-title', action: 'program', prepare: 'focus', trigger: 'click' },
  { id: 'keyboard-entry', action: 'keyboard', prepare: 'focus', trigger: 'click' },
  { id: 'hover-title-passive-marker', action: 'click', prepare: 'hover-focus' },
  { id: 'hover-click-owner', action: 'click', prepare: 'hover-focus', owner: 'click' },
  { id: 'hover-owner-replacement', action: 'enter', owner: 'enter', provider: true },
  { id: 'pointer-enters-popup', action: 'child', prepare: 'hover' }
];

interface SubmenuNodes {
  panel: ElementHandle;
  item: ElementHandle;
  draft: ElementHandle;
}

/** Даёт раскрытию отработать до отложенного фокуса дочерней строки. */
function settleSubmenu(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 9; frame++) await new Promise(requestAnimationFrame);
  });
}

/** Сохраняет редактируемое поле и готовит фокус или положение указателя. */
export async function prepareSubmenuGesture(page: Page, panel: Locator, profile: SubmenuGestureProfile) {
  const title = page.getByRole('menuitem', { name: 'Branch', exact: true });
  const item = panel.getByRole('menuitem', { name: 'Alpha', exact: true });
  const draft = panel.getByRole('textbox', { name: 'Submenu draft', exact: true });
  await draft.fill('Edited submenu draft');

  if (profile.prepare === 'hover' || profile.prepare === 'return' || profile.prepare === 'hover-focus') {
    await title.hover();
    await settleSubmenu(page);
  }
  if (profile.prepare === 'return') await page.mouse.move(860, 620);
  if (profile.prepare === 'focus' || profile.prepare === 'hover-focus') await title.focus();
  await settleSubmenu(page);

  return {
    title,
    item,
    nodes: { panel: await panel.elementHandle(), item: await item.elementHandle(),
      draft: await draft.elementHandle() }
  };
}

/** Меняет цель стабильно переданной функции или делегирует это обработчику заголовка. */
export async function changeSubmenuTarget(page: Page, profile: SubmenuGestureProfile) {
  await page.evaluate(owner => {
    const root = document.getElementById('submenu-gesture-fixture');
    if (!root) throw new Error('Missing submenu gesture fixture');
    if (owner) {
      root.setAttribute('data-host-armed', '');
      return;
    }

    const old = document.getElementById('submenu-host-one');
    const next = document.getElementById('submenu-host-two');
    if (!old || !next) throw new Error('Missing submenu hosts');
    old.removeAttribute('data-submenu-target');
    next.setAttribute('data-submenu-target', '');
  }, profile.owner);
  await settleSubmenu(page);
}

/** Вызывает один настоящий жест, не повторяя попадание при пересоздании панели. */
export async function performSubmenuGesture(
  page: Page, title: Locator, item: Locator, profile: SubmenuGestureProfile
) {
  switch (profile.action) {
    case 'enter':
      await title.hover();
      break;
    case 'leave':
      await page.mouse.move(860, 620);
      break;
    case 'focus':
      await title.focus();
      break;
    case 'sibling-focus':
      await page.getByRole('menuitem', { name: 'Beta', exact: true }).focus();
      break;
    case 'click':
      await title.click();
      break;
    case 'program':
      await title.evaluate(element => {
        if (!(element instanceof HTMLElement)) throw new Error('Missing submenu title');
        element.click();
      });
      break;
    case 'keyboard':
      await page.keyboard.press('Enter');
      break;
    case 'child': {
      const box = await item.boundingBox();
      if (!box) throw new Error('Missing submenu row bounds');
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      break;
    }
  }
  await settleSubmenu(page);
}

/** Читает живую панель, редактируемое содержимое и фокус по DOM обеих реализаций. */
export function readSubmenuGesture(page: Page, nodes: SubmenuNodes) {
  return page.evaluate(previous => {
    const popup = [...document.querySelectorAll('.submenu-gesture-panel')].find(node =>
      node.getClientRects().length > 0 && getComputedStyle(node).visibility === 'visible');
    const item = popup?.querySelector('[data-submenu-row="alpha"]');
    const input = popup?.querySelector<HTMLInputElement>('[data-submenu-draft]');
    const active = document.activeElement;
    const focus = active?.hasAttribute('data-submenu-draft') ? 'draft'
      : active?.getAttribute('role') === 'menuitem' ? active.textContent?.trim() : null;
    const host = popup?.closest('[data-submenu-host]');

    return {
      host: host?.id ?? null,
      samePanel: popup === previous.panel,
      sameItem: item === previous.item,
      sameDraft: input === previous.draft,
      focus,
      draft: input?.value ?? null,
      selected: item?.classList.contains('ant-menu-item-selected') ?? false
    };
  }, nodes);
}

/** Возвращает полный журнал, чтобы выделить события проверяемого жеста. */
export async function readSubmenuGestureEvents(page: Page): Promise<unknown[][]> {
  const output = await page.locator('#submenu-gesture-events').textContent();
  return JSON.parse(output ?? '[]');
}
