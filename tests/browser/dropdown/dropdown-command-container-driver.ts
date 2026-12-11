// Сопоставляет активацию команды и состояние того же меню при смене контейнера.
import type { ElementHandle, Locator, Page } from '@playwright/test';
import { settlePointContainer } from '../popup-point-container.ts';

export interface DropdownCommandProfile {
  id: string;
  change: 'item' | 'click' | 'select' | 'deselect' | 'close' | 'marker';
  close?: 'accept' | 'reject';
  activation?: 'keyboard' | 'programmatic';
  provider?: boolean;
  replace?: boolean;
  cancel?: boolean;
  fixedSelection?: boolean;
}

export const dropdownCommandProfiles: readonly DropdownCommandProfile[] = [
  { id: 'select-mount', change: 'select' },
  { id: 'deselect-replace', change: 'deselect', activation: 'keyboard', provider: true, replace: true },
  { id: 'item-click-mount', change: 'item', provider: true },
  { id: 'menu-click-mount', change: 'click' },
  { id: 'canceled-replace', change: 'item', replace: true, cancel: true },
  { id: 'controlled-selection', change: 'select', fixedSelection: true },
  { id: 'rejected-close', change: 'close', close: 'reject', activation: 'keyboard' },
  { id: 'accepted-close', change: 'close', close: 'accept' },
  { id: 'external-marker', change: 'marker', provider: true },
  { id: 'external-marker-keyboard', change: 'marker', provider: true, activation: 'keyboard' },
  { id: 'external-marker-programmatic', change: 'marker', provider: true, activation: 'programmatic' }
];

interface CommandNodes {
  panel: ElementHandle<HTMLElement | SVGElement>;
  item: ElementHandle<HTMLElement | SVGElement>;
}

/** Открывает меню и фокусирует команду перед активацией. */
export async function openDropdownCommand(page: Page, panel: Locator) {
  await page.getByRole('button', { name: 'Commands', exact: true }).click();
  const item = panel.getByRole('menuitem', { name: 'Alpha', exact: true });
  await item.focus();
  await settlePointContainer(page);
  const nodes = { panel: await panel.elementHandle(), item: await item.elementHandle() };
  return { item, nodes };
}

/** Переключает внешний маркер без обновления props или обработчиков владельца. */
export async function changeCommandMarker(page: Page) {
  await page.evaluate(() => {
    const previous = document.getElementById('command-host-one');
    const next = document.getElementById('command-host-two');
    if (!previous || !next) throw new Error('Missing command container hosts');

    previous.removeAttribute('data-command-target');
    next.setAttribute('data-command-target', '');
  });
  await settlePointContainer(page);
}

/** Активирует пункт мышью, клавиатурой или DOM-методом click(). */
export async function activateDropdownCommand(page: Page, item: Locator, profile: DropdownCommandProfile) {
  if (profile.activation === 'keyboard') {
    await page.keyboard.press('Enter');
  }
  else if (profile.activation === 'programmatic') {
    await item.evaluate(element => {
      if (!(element instanceof HTMLElement)) throw new Error('Missing HTML command item');
      element.click();
    });
  }
  else {
    await item.click();
  }
  await settlePointContainer(page);
}

/** Читает видимое состояние, текущий хост, идентичность элементов и журнал уведомлений. */
export function readDropdownCommand(page: Page, nodes: CommandNodes) {
  return page.evaluate(previous => {
    const panels = Array.from(document.querySelectorAll('.command-container-panel'));
    const popup = panels.find(node => node.getClientRects().length > 0
      && getComputedStyle(node).visibility !== 'hidden');
    const item = popup?.querySelector('[data-command-key="alpha"]');
    const selected = Array.from(popup?.querySelectorAll('.ant-dropdown-menu-item-selected') ?? [],
      row => row.getAttribute('data-command-key'));
    const output = document.getElementById('command-container-events')?.textContent;

    return {
      host: popup?.closest('[data-command-host]')?.id ?? null,
      samePanel: popup === previous.panel,
      sameItem: item === previous.item,
      focused: Boolean(item && item === document.activeElement),
      selected,
      events: JSON.parse(output ?? '[]') as unknown[][]
    };
  }, nodes);
}
