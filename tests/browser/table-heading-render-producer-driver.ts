import type { Page } from '@playwright/test';

export interface HeadingProducerRow {
  key: string;
  score: number;
}

export const headingProducerRows: HeadingProducerRow[] = [
  { key: 'a', score: 9 }, { key: 'b', score: 1 }, { key: 'c', score: 5 }
];
export const headingProducerViewport = { width: 1000, height: 750 };

/** Reads the visible title, icons, and records across the native and React layouts. */
async function headingFrame(page: Page, opened: boolean) {
  const heading = await page.locator('#table-heading-render-producer').evaluate(root => {
    const score = root.querySelector('#producer-score-heading');
    const sort = score?.querySelector('.ant-table-column-sorters');
    const title = sort?.querySelector('.ant-table-column-title')?.textContent ?? '';
    const contents = sort?.textContent?.trimStart() ?? '';
    return {
      group: root.querySelector('#producer-group-heading')?.textContent?.trim(),
      title: title.trim(),
      order: score?.getAttribute('aria-sort') ?? null,
      sortIcon: contents.slice(title.trimStart().length).trim(),
      filterIcon: score?.querySelector('.ant-table-filter-trigger')?.textContent?.trim(),
      zero: root.querySelector('#producer-zero-heading')?.textContent?.trim(),
      rows: [...root.querySelectorAll('tr[data-row-key]')].map(row => row.getAttribute('data-row-key')),
      events: JSON.parse(root.querySelector('[data-heading-producer-events]')?.textContent ?? '[]') as unknown[]
    };
  });
  if (!opened) {
    return { ...heading, popup: null };
  }

  const label = await page.locator('[data-produced-popup-label]').textContent();
  const panel = await page.locator('.ant-table-filter-dropdown').textContent();
  const state = panel?.match(/ant-dropdown-custom\/[\w,-]+\/2\/[01]/)?.[0] ?? null;
  return { ...heading, popup: { label, state } };
}

/** Invokes the same authored controls and captures the resulting applied and draft states. */
export async function observeHeadingProducer(page: Page) {
  const score = page.locator('#producer-score-heading');
  const filter = score.locator('.ant-table-filter-trigger');
  const sort = score.locator('[data-produced-heading-label]');
  const popup = page.locator('.ant-table-filter-dropdown');
  await score.waitFor();
  const frames = [await headingFrame(page, false)];

  await filter.click();
  await popup.waitFor();
  frames.push(await headingFrame(page, true));

  await popup.getByRole('button', { name: 'Choose high' }).click();
  frames.push(await headingFrame(page, true));
  await popup.getByRole('button', { name: 'Apply here' }).click();
  frames.push(await headingFrame(page, true));

  await popup.getByRole('button', { name: 'Choose low' }).click();
  frames.push(await headingFrame(page, true));
  await popup.getByRole('button', { name: 'Discard draft' }).click();
  await popup.waitFor({ state: 'hidden' });
  frames.push(await headingFrame(page, false));

  await sort.click();
  frames.push(await headingFrame(page, false));
  await sort.click();
  frames.push(await headingFrame(page, false));

  await filter.click();
  await popup.waitFor();
  frames.push(await headingFrame(page, true));
  await popup.getByRole('button', { name: 'Clear filter' }).click();
  await popup.waitFor({ state: 'hidden' });
  frames.push(await headingFrame(page, false));

  return frames;
}
