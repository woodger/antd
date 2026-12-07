import type { Page } from '@playwright/test';

export const tablePanelProducerProfiles = ['inline', 'top', 'bottom'] as const;
export type TablePanelProducerProfile = typeof tablePanelProducerProfiles[number];
export interface TablePanelProducerRow { key: number; score: number; }
export const tablePanelProducerRows: TablePanelProducerRow[] = Array.from({ length: 18 }, (_, index) => ({
  key: index + 1, score: 20 - index
}));
export const tablePanelProducerViewport = { width: 1100, height: 700 };
export const tablePanelProducerPageSizes = { inline: 2, top: 4, bottom: 6 };

/** Reads the panels and the summary's placement using the markers of each implementation. */
function panelProducerFrame(page: Page) {
  return page.locator('#table-panel-render-producer').evaluate(root => {
    const title = root.querySelector('.ant-table-title');
    const footer = root.querySelector('.ant-table-footer');
    const summary = root.querySelector<HTMLTableSectionElement>('tfoot.ant-table-summary');
    const band = summary?.closest('div.ant-table-header, div.ant-table-summary');
    let placement = summary?.dataset.fixed ?? 'inline';
    if (band) {
      placement = band.classList.contains('ant-table-header') ? 'top' : 'bottom';
    }
    return {
      title: title?.textContent ?? null,
      footer: footer?.textContent ?? null,
      summary: summary ? {
        placement,
        rows: [...summary.rows].map(row => [row.getAttribute('data-summary-keys'), row.textContent])
      } : null,
      changes: JSON.parse(root.querySelector('[data-panel-producer-events]')?.textContent ?? '[]') as unknown[]
    };
  });
}

/** Updates the page and owner props while observing the data passed to all three callbacks. */
export async function observeTablePanelProducer(page: Page) {
  const root = page.locator('#table-panel-render-producer');
  await root.locator('.ant-table-title').waitFor({ state: 'visible' });
  const frames = [await panelProducerFrame(page)];
  await root.locator('.ant-pagination-item-2').click();
  frames.push(await panelProducerFrame(page));

  for (const name of ['Sort scores', 'Keep even keys', 'Clear rows']) {
    await root.getByRole('button', { name, exact: true }).click();
    frames.push(await panelProducerFrame(page));
  }
  return frames;
}
