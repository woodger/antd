import type { Page } from '@playwright/test';
import { pickerCellTargets, type PickerCellProducerFamily } from './fixtures/picker-cell-producer-cases.ts';

/** Observes outer cell ownership and supplied markup under each implementation's stable selectors. */
export async function observePickerCellProducer(page: Page, family: PickerCellProducerFamily) {
  const selector = '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden):not([hidden])';
  const fields = page.locator('#cell-producer-field input');
  const targets = pickerCellTargets(family);
  const frames = [];
  const endpoints = family.endsWith('range') ? [0, 1] : [0];
  const initial = await page.evaluate(() => Reflect.get(window, 'readPickerCellProducer')());
  for (const endpoint of endpoints) {
    if (endpoint === 1) {
      await page.locator(selector).getByRole('button', { name: 'OK' }).click();
    }
    await fields.nth(endpoint).click();
    await page.locator(selector).waitFor({ state: 'attached' });
    if (endpoints.length === 2) {
      await page.waitForFunction(({ key, range }) => {
        const { records } = Reflect.get(window, 'readPickerCellProducer')();
        return records[key]?.range === range;
      }, { key: targets[0], range: endpoint === 0 ? 'start' : 'end' });
    }
    await page.evaluate(async () => {
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    });
    frames.push(await page.evaluate(({ selector, targets, family, endpoint }) => {
      const popup = document.querySelector(selector);
      const { records } = Reflect.get(window, 'readPickerCellProducer')();
      const cells = targets.map(key => {
        const [unit, value] = key.split(':');
        const column = popup?.querySelector(`ul[data-type="${unit}"],ul[aria-label="${unit}"]`);
        const node = unit === 'date' ? popup?.querySelector(`td[title="${value}"]`)
          : column?.querySelector(`li[data-value="${value}"],li[data-picker-time-value="${value}"]`);
        if (!node || !records[key]) {
          const available = Object.keys(records).filter(record => record.startsWith(unit + ':'));
          const reason = node ? 'callback argument' : 'cell';
          throw new Error(`Missing ${family} ${reason} for endpoint ${endpoint} and ${key}. Observed ${available.join(', ')}`);
        }
        return {
          key, owner: node.tagName, text: node.textContent?.trim(), info: records[key],
          origin: Boolean(node.querySelector('.ant-picker-cell-inner,.ant-picker-time-panel-cell-inner')),
          custom: Boolean(node.querySelector('[data-produced-cell]')),
          disabled: node.classList.contains('ant-picker-cell-disabled')
            || node.classList.contains('ant-picker-time-panel-cell-disabled')
        };
      });
      return { cells };
    }, { selector, targets, family, endpoint }));
  }

  if (family === 'date') {
    const popup = page.locator(selector);
    await popup.locator('td[title="2025-02-21"]').evaluate(cell => (cell as HTMLElement).click());
    await popup.locator('td[title="2025-02-20"]').click();
  }
  else if (family === 'time') {
    const popup = page.locator(selector);
    await popup.locator('ul[data-type="hour"] li[data-value="15"]').click();
    await popup.getByRole('button', { name: 'OK' }).click();
  }

  const { changes } = await page.evaluate(() => Reflect.get(window, 'readPickerCellProducer')());
  return { initial, frames, changes };
}
