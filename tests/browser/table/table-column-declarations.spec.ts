import type { Locator, Page } from '@playwright/test';
import reference from '../../reference/ant-design-table-column-declarations-reference.json' with {
  type: 'json'
};
import { expect, test } from '../test';

/** Reads the visible column grid and rows in the same form as the React projection. */
async function readTable(table: Locator) {
  return table.evaluate(element => {
    if (!(element instanceof HTMLTableElement)) {
      throw new Error('Missing native table');
    }

    const heads = [...element.tHead?.rows ?? []].map(row => [...row.cells].map(cell => ({
      text: cell.innerText.trim(),
      colSpan: cell.colSpan,
      rowSpan: cell.rowSpan,
      sort: cell.getAttribute('aria-sort')
    })));
    const rows = [...element.querySelectorAll<HTMLTableRowElement>('tbody tr[data-row-key]')]
      .map(row => ({
        key: row.dataset.rowKey,
        cells: [...row.cells].map(cell => cell.textContent.trim())
      }));

    return { heads, rows };
  });
}

/** Keeps the assertion on the rendered DOM while keyed declarations settle. */
async function compareTable(table: Locator, state: typeof reference.ssr.children) {
  await expect.poll(() => readTable(table)).toEqual(state);
}

/** Clicks a control without relying on the order of the fixture's buttons. */
async function control(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).click();
}

test('Table applies declared column defaults and retains state across keyed column moves', async ({
  page
}) => {
  await page.goto('/?fixture=table-column-declarations');

  const host = page.getByTestId('declarative-table');
  const table = host.getByRole('table');
  await expect(table).toBeVisible();
  await compareTable(table, reference.ssr.children);
  await expect(page.getByTestId('declared-table-ref')).toHaveText('wrapper');
  const original = await table.elementHandle();
  const score = table.getByRole('columnheader', { name: 'Score', exact: true });
  await score.getByRole('button').click();

  await compareTable(table, reference.browser.sorted);
  await expect(page.getByTestId('declared-sorter')).toHaveText('descend');

  await control(page, 'Reorder');
  await compareTable(table, reference.browser.reordered);
  await control(page, 'Toggle group column');
  await compareTable(table, reference.browser.inserted);
  await control(page, 'Toggle group column');
  await compareTable(table, reference.browser.removed);

  await control(page, 'Use columns');

  await compareTable(table, reference.browser.explicit);
  await expect(host.locator('[data-ant-table-column-declarations]')).toHaveCount(0);

  await control(page, 'Use declarations');

  await compareTable(table, reference.browser.restored);
  expect(await table.evaluate((node, before) => node === before, original)).toBe(true);
  await expect(page.getByTestId('declared-table-events')).toHaveText(JSON.stringify(
    reference.browser.events
  ));
});
