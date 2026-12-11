import type { Page } from '@playwright/test';

export interface TableProducerRow {
  key: string;
  metrics?: { scores: readonly (number | null | boolean)[]; };
  children?: TableProducerRow[];
}

export const tableProducerRows: TableProducerRow[] = [
  {
    key: 'parent',
    metrics: { scores: [0] },
    children: [{ key: 'blank', metrics: { scores: [null] } }, { key: 'missing' }]
  },
  { key: 'tail', metrics: { scores: [false] } },
  { key: 'page-two', metrics: { scores: [8] } }
];
export const tableProducerViewport = { width: 1024, height: 700 };
export const tableProducerWidth = 460;

/** Reads the rendered content and its attributes. The tree controls sit outside the ellipsis wrapper. */
function readTableProducerFrame(page: Page) {
  return page.locator('#table-cell-render-producer').evaluate(root =>
    [...root.querySelectorAll('.ant-table-row[data-row-key]')].map(row => ({
      key: row.getAttribute('data-row-key'),
      cells: [...row.querySelectorAll('[data-producer-column]')].map(cell => {
        const wrapper = cell.querySelector('.ant-table-cell-content');
        const content = wrapper ?? cell;
        return {
          column: cell.getAttribute('data-producer-column'),
          index: cell.getAttribute('data-producer-index'),
          text: content.textContent,
          title: cell.getAttribute('title'),
          ellipsisWrapper: Boolean(wrapper),
          fragment: Boolean(content.querySelector('[data-producer-fragment]'))
        };
      })
    })));
}

/** Checks sibling indices after expansion and after moving between data pages. */
export async function observeTableCellProducer(page: Page) {
  const table = page.locator('#table-cell-render-producer');
  await table.locator('[data-row-key="tail"]').waitFor({ state: 'visible' });
  const frames = [await readTableProducerFrame(page)];

  await table.locator('.ant-pagination-item-2').click();
  await table.locator('[data-row-key="page-two"]').waitFor({ state: 'visible' });
  frames.push(await readTableProducerFrame(page));

  await table.locator('.ant-pagination-item-1').click();
  await table.locator('[data-row-key="tail"]').waitFor({ state: 'visible' });
  frames.push(await readTableProducerFrame(page));
  return frames;
}
