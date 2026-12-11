// Сценарии выбора с владельцем value и чтение публичного состояния поля.
import type { Page } from '@playwright/test';

type RawValue = string | number;
type Entry = RawValue | { value: RawValue; label: string };
export type ControlledValue = Entry | Entry[] | null | undefined;
type Action = 'choose-beta' | 'choose-zero' | 'free-tag' | 'remove' | 'clear' | 'accept';

interface Profile {
  id: string;
  mode?: 'multiple' | 'tags';
  labelInValue?: boolean;
  initial: ControlledValue;
  actions: readonly Action[];
}

const textOptions = [
  { value: '', label: 'Empty key' },
  { value: 'b', label: 'Beta' }
];

/** Оставляет строковые опции для свободного ввода и добавляет 0 в остальных режимах. */
export function selectControlledOptions(mode: Profile['mode']) {
  return mode === 'tags' ? textOptions : [{ value: 0, label: 'Zero' }, ...textOptions];
}

export const selectControlledProfiles: readonly Profile[] = [
  {
    id: 'single-zero', initial: 0,
    actions: ['choose-beta', 'choose-beta', 'clear', 'accept', 'choose-beta']
  },
  {
    id: 'single-labeled', labelInValue: true, initial: { value: 0, label: 'Owner label' },
    actions: ['choose-beta', 'choose-zero', 'accept', 'choose-beta']
  },
  {
    id: 'single-empty-string', initial: '',
    actions: ['choose-beta', 'clear', 'accept', 'choose-zero']
  },
  {
    id: 'single-null', initial: null,
    actions: ['choose-beta', 'choose-beta', 'accept', 'choose-beta']
  },
  {
    id: 'multiple', mode: 'multiple', initial: [0],
    actions: ['choose-beta', 'choose-beta', 'remove', 'clear', 'accept', 'choose-beta']
  },
  {
    id: 'tags', mode: 'tags', initial: [],
    actions: ['free-tag', 'free-tag', 'accept', 'free-tag']
  }
];

/** Вызывает одинаковый пользовательский выбор через клавиатуру или видимую строку списка. */
export async function actControlledSelect(page: Page, action: Action) {
  const field = page.locator('#select-controlled-value-fixture');
  if (action === 'accept') {
    await field.locator('#controlled-value-accept').evaluate((button: HTMLButtonElement) => button.click());
    return;
  }
  if (action === 'remove') {
    await field.locator('.ant-select-selection-item-remove').first().click();
    return;
  }
  if (action === 'clear') {
    await field.locator('.ant-select').hover();
    await field.locator('.ant-select-clear, button.clear').click();
    return;
  }

  const editor = field.getByRole('combobox');
  if (await editor.getAttribute('aria-expanded') !== 'true') {
    await editor.click();
  }
  if (action === 'free-tag') {
    await editor.fill('free');
    await page.getByRole('option', { name: 'free', exact: true }).waitFor();
    await editor.press('Enter');
    return;
  }

  const label = action === 'choose-beta' ? 'Beta' : 'Zero';
  await page.getByRole('option', { name: label, exact: true }).click();
}

/** Читает подписи выбора, видимые aria-selected, значение владельца и порядок событий. */
export function observeControlledSelect() {
  const editor = document.getElementById('controlled-value-editor');
  const root = editor?.closest('.ant-select');
  if (!editor || !root) {
    throw new Error('Missing mounted controlled Select');
  }

  const labels = Array.from(root.querySelectorAll('.ant-select-selection-item-content'),
    item => item.textContent);
  const single = root.querySelector('.ant-select-content-has-value');
  if (single && !labels.length) labels.push(single.textContent);

  const listId = editor.getAttribute('aria-controls');
  const list = listId && editor.getAttribute('aria-expanded') === 'true'
    ? document.getElementById(listId) : null;
  const selected = list && Array.from(list.querySelectorAll('[role="option"][aria-selected="true"]'),
    option => option.textContent);
  const owner = document.getElementById('controlled-value-owner')?.textContent;
  const events = document.getElementById('controlled-value-events')?.textContent;

  return { labels, selected, owner: JSON.parse(owner ?? 'null'), events: JSON.parse(events ?? 'null') };
}
