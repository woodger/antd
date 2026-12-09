// Сравнивает перенос списка и состояние активного пункта после клавиши или движения мыши.
import type { ElementHandle, Locator, Page } from '@playwright/test';

export interface ActivationProfile {
  id: string;
  family: 'Select' | 'AutoComplete';
  mode?: 'multiple' | 'tags';
  provider?: boolean;
  target: 'existing' | 'added' | 'replaced';
  action: 'ArrowDown' | 'ArrowUp' | 'hover' | 'hover-active';
  oneOption?: boolean;
  neutral?: boolean;
  virtual?: boolean;
  noListener?: boolean;
  backfill?: boolean;
}

export const activationProfiles: readonly ActivationProfile[] = [
  { id: 'select-multiple', family: 'Select', mode: 'multiple', target: 'existing', action: 'ArrowDown' },
  { id: 'select-provider-up', family: 'Select', mode: 'multiple', provider: true,
    target: 'existing', action: 'ArrowUp' },
  { id: 'select-single-unset', family: 'Select', neutral: true, target: 'existing', action: 'ArrowDown' },
  { id: 'select-tags-hover', family: 'Select', mode: 'tags', provider: true,
    target: 'existing', action: 'hover' },
  { id: 'select-active-hover', family: 'Select', mode: 'multiple',
    target: 'existing', action: 'hover-active' },
  { id: 'select-unchanged-index', family: 'Select', mode: 'multiple', oneOption: true,
    target: 'existing', action: 'ArrowDown' },
  { id: 'select-added-on-active', family: 'Select', mode: 'multiple', target: 'added', action: 'ArrowDown' },
  { id: 'select-replaced-on-active', family: 'Select', mode: 'tags', provider: true,
    target: 'replaced', action: 'ArrowDown' },
  { id: 'select-unchanged-index-added', family: 'Select', mode: 'multiple', oneOption: true,
    target: 'added', action: 'ArrowDown' },
  { id: 'select-unchanged-index-replaced', family: 'Select', mode: 'multiple', oneOption: true,
    target: 'replaced', action: 'ArrowDown' },
  { id: 'select-no-listener', family: 'Select', mode: 'multiple', noListener: true,
    target: 'existing', action: 'ArrowDown' },
  { id: 'select-virtual', family: 'Select', mode: 'multiple', virtual: true,
    target: 'existing', action: 'ArrowDown' },
  { id: 'autocomplete', family: 'AutoComplete', target: 'existing', action: 'ArrowDown' },
  { id: 'autocomplete-hover', family: 'AutoComplete', provider: true, target: 'existing', action: 'hover' },
  { id: 'autocomplete-added-on-active', family: 'AutoComplete', target: 'added', action: 'ArrowDown' },
  { id: 'autocomplete-replaced-on-active', family: 'AutoComplete', provider: true,
    target: 'replaced', action: 'ArrowDown' },
  { id: 'autocomplete-backfill', family: 'AutoComplete', backfill: true,
    target: 'existing', action: 'ArrowDown' }
];

interface ActivationNodes {
  panel: ElementHandle<HTMLElement | SVGElement>;
  editor: ElementHandle<HTMLElement | SVGElement>;
}

/** Создаёт одинаковые фильтруемые опции и длинную коллекцию для проверки прокрутки. */
export function activationOptions(profile: ActivationProfile) {
  const labels = profile.virtual
    ? Array.from({ length: 32 }, (_, index) => `Row ${String(index + 1).padStart(2, '0')}`)
    : profile.oneOption ? ['Alpha'] : ['Alpha', 'Beta', 'Delta'];
  return labels.map(label => ({ value: label, label }));
}

/** Даёт рендеру, позиционированию списка и его событиям дойти до одного кадра. */
export function settleActivation(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
  });
}

/** Открывает список с поиском, при необходимости уводя активный пункт за первый экран. */
export async function prepareActivation(page: Page, panel: Locator, profile: ActivationProfile) {
  const editor = page.getByRole('combobox');
  await editor.click();
  await panel.waitFor();
  await editor.fill(profile.virtual ? 'row' : 'a');
  if (profile.virtual) {
    for (let index = 0; index < 8; index++) {
      await editor.press('ArrowDown');
      await settleActivation(page);
    }
  }
  if (profile.action === 'hover-active') {
    await panel.getByText('Alpha', { exact: true }).filter({ visible: true }).last().hover();
  }
  await settleActivation(page);
}

/** Меняет существующий хост через DOM и разрешает владельцу монтировать хост из onActive. */
export function armActivation(page: Page, retarget: boolean, profile: ActivationProfile) {
  return page.evaluate(({ retarget, target }) => {
    const root = document.getElementById('select-activation-container-fixture');
    if (!root) throw new Error('Missing fixture for popup activation');
    root.toggleAttribute('data-activation-armed', retarget && target !== 'existing');
    if (retarget && target === 'existing') {
      document.getElementById('activation-host-one')?.removeAttribute('data-activation-target');
      document.getElementById('activation-host-two')?.setAttribute('data-activation-target', '');
    }
  }, { retarget, target: profile.target });
}

/** Меняет активный пункт подлинной клавишей или движением указателя. */
export async function performActivation(page: Page, panel: Locator, profile: ActivationProfile) {
  const { action } = profile;
  if (action === 'hover' || action === 'hover-active') {
    const label = action === 'hover' ? 'Beta' : 'Alpha';
    const option = panel.getByText(label, { exact: true }).filter({ visible: true }).last();
    await option.hover({ position: { x: 10, y: 9 } });
  }
  else {
    await page.getByRole('combobox').press(action);
  }
  await settleActivation(page);
}

/** Отмечает, с какого места читать callbacks текущего жеста. */
export function activationEventCount(page: Page) {
  return page.locator('#activation-events').evaluate(node => {
    const events: unknown[] = JSON.parse(node.textContent || '[]');
    return events.length;
  });
}

/** Читает положение панели, тождество DOM, фокус, ARIA и результат навигации. */
export function readActivation(panel: Locator, nodes: ActivationNodes, previousEvents: number) {
  return panel.evaluate((node, { nodes, previousEvents }) => {
    const doc = node.ownerDocument;
    const editor = doc.querySelector<HTMLInputElement>('#activation-editor');
    if (!editor) throw new Error('Missing popup activation editor');

    const activeId = editor.getAttribute('aria-activedescendant');
    const active = activeId ? doc.getElementById(activeId)?.textContent?.trim() ?? null : null;
    const current = node.querySelector('.ant-select-item-option-active');
    const highlighted = current?.querySelector('.ant-select-item-option-content')?.textContent?.trim() ?? null;
    const holder = node.querySelector('.ant-select-dropdown-list-holder');
    const previousHolder = nodes.panel.querySelector('.ant-select-dropdown-list-holder');
    const output = doc.getElementById('activation-events')?.textContent;
    const events: unknown[][] = JSON.parse(output || '[]');

    return {
      host: node.closest('[data-activation-host]')?.id ?? null,
      samePanel: node === nodes.panel,
      sameHolder: holder === previousHolder,
      sameEditor: editor === nodes.editor,
      focused: editor === doc.activeElement,
      query: editor.value,
      active,
      highlighted,
      scrolled: Boolean(holder && holder.scrollTop > 0),
      events: events.slice(previousEvents)
    };
  }, { nodes, previousEvents });
}
