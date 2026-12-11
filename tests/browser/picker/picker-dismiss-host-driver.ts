// Сравнивает время жизни полей пикера и панели после запроса на закрытие.
import type { ElementHandle, Page } from '@playwright/test';
import { settleDismissal } from '../popup/overlay-dismiss-host-driver.ts';

type Family = 'date' | 'date-range' | 'time' | 'time-range';
type Host = 'same' | 'passive' | 'mounted' | 'replaced';
type Action = 'escape' | 'outside' | 'confirm';

export interface PickerDismissProfile {
  id: string;
  family: Family;
  host: Host;
  action: Action;
  endpoint?: 'end';
  sync?: true;
  accept?: 'close' | 'unmount';
  notify?: false;
}

const families: readonly Family[] = ['date', 'date-range', 'time', 'time-range'];
const hosts: readonly Host[] = ['same', 'passive', 'mounted', 'replaced'];

export const pickerDismissProfiles: readonly PickerDismissProfile[] = [
  ...families.flatMap(family => hosts.map(host => ({
    id: `${family}-escape-${host}`,
    family, host, action: 'escape' as const,
    ...(family.endsWith('-range') && host === 'replaced' ? { endpoint: 'end' as const } : {})
  }))),
  ...families.map(family => ({
    id: `${family}-outside-owner`,
    family,
    host: family.endsWith('-range') ? 'mounted' as const : 'replaced' as const,
    action: 'outside' as const
  })),
  {
    id: 'date-escape-synchronous-owner', family: 'date', host: 'mounted', action: 'escape', sync: true
  },
  {
    id: 'date-range-escape-accepted', family: 'date-range', host: 'replaced',
    action: 'escape', accept: 'close'
  },
  {
    id: 'time-range-escape-unmount', family: 'time-range', host: 'replaced',
    action: 'escape', accept: 'unmount', sync: true
  },
  { id: 'date-escape-unobserved', family: 'date', host: 'passive', action: 'escape', notify: false },
  { id: 'date-confirm-owner', family: 'date', host: 'replaced', action: 'confirm' },
  { id: 'time-confirm-owner', family: 'time', host: 'mounted', action: 'confirm' }
];

export const pickerDismissIds = {
  fixture: 'picker-dismiss-host-fixture',
  control: 'picker-dismiss-control',
  outside: 'picker-dismiss-outside',
  first: 'picker-dismiss-one',
  second: 'picker-dismiss-two',
  events: 'picker-dismiss-events'
};
const popupSelector = '.ant-picker-dropdown';
const marker = 'data-picker-dismiss-target';

interface PickerDismissElements {
  popup: ElementHandle;
  editors: ElementHandle[];
}

/** Фокусирует поле и меняет текст в футере, сохраняя фокус поля. */
export async function preparePickerDismissal(page: Page, profile: PickerDismissProfile) {
  const editors = page.locator('#' + pickerDismissIds.control + ' input');
  const focused = profile.endpoint === 'end' ? editors.last() : editors.first();
  await focused.focus();

  const popup = page.locator(popupSelector).filter({ visible: true });
  const draft = popup.getByRole('textbox', { name: 'Picker dismissal draft' });
  await draft.evaluate(input => {
    if (!(input instanceof HTMLInputElement)) throw new Error('Missing picker draft');
    input.value = 'Edited picker draft';
  });
  await settleDismissal(page);

  return { popup: await popup.elementHandle(), editors: await editors.elementHandles() };
}

/** Меняет результат поиска контейнера без вызова обработчиков пикера или владельца. */
export async function markPickerHost(page: Page, second: boolean) {
  await page.evaluate(({ ids, marker, second }) => {
    const firstHost = document.getElementById(ids.first);
    const secondHost = document.getElementById(ids.second);
    if (!firstHost || !secondHost) throw new Error('Missing picker hosts');

    firstHost.toggleAttribute(marker, !second);
    secondHost.toggleAttribute(marker, second);
  }, { ids: pickerDismissIds, marker, second });
  await settleDismissal(page);
}

/** Запрашивает закрытие любым из проверяемых пользовательских действий. */
export async function dismissPicker(page: Page, action: Action) {
  if (action === 'escape') await page.keyboard.press('Escape');
  else if (action === 'outside') await page.locator('#' + pickerDismissIds.outside).click();
  else {
    const popup = page.locator(popupSelector).filter({ visible: true });
    await popup.getByRole('button', { name: 'OK', exact: true }).click();
  }
  await settleDismissal(page);
}

/** Читает состояние портала, значения полей, их фокус и идентичность DOM-узлов. */
export function readPickerDismissal(page: Page, elements: PickerDismissElements) {
  return page.evaluate(({ ids, selector, elements }) => {
    const panels = [...document.querySelectorAll(selector)].filter(node =>
      node.getClientRects().length > 0 && getComputedStyle(node).visibility === 'visible');
    const editors = [...document.querySelectorAll<HTMLInputElement>('#' + ids.control + ' input')];
    const events = document.getElementById(ids.events)?.textContent;
    const focused = document.activeElement;

    return {
      panels: panels.map(panel => ({
        host: panel.closest('[data-picker-dismiss-host]')?.id ?? null,
        same: panel === elements.popup,
        draft: panel.querySelector<HTMLInputElement>('[aria-label="Picker dismissal draft"]')?.value
          ?? null
      })),
      originalEditors: editors.length === elements.editors.length
        && editors.every((editor, index) => editor === elements.editors[index]),
      values: editors.map(editor => editor.value),
      activeEditor: focused ? editors.findIndex(editor => editor === focused) : -1,
      firstHost: Boolean(document.getElementById(ids.first)),
      events: JSON.parse(events ?? '[]') as unknown[][]
    };
  }, { ids: pickerDismissIds, selector: popupSelector, elements });
}

/** Освобождает дескрипторы после проверки идентичности DOM-узлов. */
export async function disposePickerDismissal(elements: PickerDismissElements) {
  await elements.popup.dispose();
  for (const editor of elements.editors) await editor.dispose();
}
