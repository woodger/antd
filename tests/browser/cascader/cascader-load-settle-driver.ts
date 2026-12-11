// Observes the loading indicator and events through the public Cascader and its option owner.
import type { Locator, Page } from '@playwright/test';

export const cascaderLoadCases = [
  { id: 'children', key: 'lazy', action: 'Finish lazy children' },
  { id: 'empty', key: 'empty', action: 'Finish empty children' },
  { id: 'explicit-leaf', key: 'lazy', action: 'Mark lazy leaf' },
  { id: 'inferred-leaf', key: 'lazy', action: 'Finish inferred leaf' }
] as const;

type LoadCase = (typeof cascaderLoadCases)[number];

/** Records the spinner before loading, after Promise settlement, and after options change. */
export async function observeCascaderLoad(page: Page, sample: LoadCase) {
  const popup = page.locator('.ant-cascader-dropdown:visible');
  const row = popup.locator(`li[data-path-key="${sample.key}"]`);
  const initial = await readState(row);
  await row.click();
  const events = page.getByLabel('Path events', { exact: true });
  await events.filter({ hasText: 'load-promise-resolved' }).waitFor();
  const pending = await readState(row);

  await page.getByRole('button', { name: sample.action, exact: true }).click();
  const settled = await readState(row);
  if (sample.id === 'inferred-leaf') {
    await row.click();
    await popup.waitFor({ state: 'hidden' });
  }

  return { initial, pending, settled, events: await events.innerText() };
}

/** Reads the shared source classes after one render frame. */
async function readState(row: Locator) {
  return row.evaluate(async element => {
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    const popup = element.closest('.ant-cascader-dropdown');
    return {
      expandable: element.classList.contains('ant-cascader-menu-item-expand'),
      loading: element.classList.contains('ant-cascader-menu-item-loading'),
      columns: popup?.querySelectorAll('[role="menu"]').length
    };
  });
}
