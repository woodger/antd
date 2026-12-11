import type { Page } from '@playwright/test';

export const calendarProducerClock = '2025-02-21T12:00:00.000Z';
export const calendarProducerValue = '2025-02-18T14:30:00.123Z';
export const calendarProducerCustomValue = '2025-04-07T08:15:00.456Z';
export const calendarProducerDisabled = '2025-02-21';
export const calendarProducerViewport = { width: 1280, height: 820 };

const dateKeys = ['2025-02-18', '2025-02-19', '2025-02-20', '2025-02-21', '2025-02-22'];
const monthKeys = ['2025-02', '2025-03', '2025-04'];

/** Gives matching date and month cells the same authored result on both platforms. */
export function calendarProducerOutput(key: string) {
  switch (key) {
    case '2025-02-19': return 'zero';
    case '2025-02-20': return 'empty';
    case '2025-02-21': return 'false';
    case '2025-02-22':
    case '2025-03': return 'wrap';
    default: return 'origin';
  }
}

/** Reads only the calendar's grid, authored content, and emitted events. */
async function calendarFrame(page: Page, keys: string[]) {
  return page.locator('#calendar-render-producer').evaluate((root, titles) => {
    const header = root.querySelector('[data-produced-header]');
    const trace = root.querySelector('[data-producer-events]');
    const cells = titles.map(title => {
      const cell = root.querySelector(`td[title="${title}"]`);
      const body = cell?.querySelector('.ant-picker-calendar-date-content') ?? cell;
      const marker = body?.querySelector('[data-produced-cell]');
      return {
        title,
        text: body?.textContent?.trim() ?? null,
        wrapper: Boolean(cell?.querySelector('.ant-picker-calendar-date')),
        origin: body?.querySelector('.ant-picker-cell-inner')?.textContent ?? null,
        marker: marker?.getAttribute('data-produced-cell') ?? null,
        disabled: Boolean(cell?.classList.contains('ant-picker-cell-disabled'))
      };
    });
    return {
      header: header ? [header.getAttribute('data-produced-header'), header.getAttribute('data-value')] : null,
      defaultHeader: Boolean(root.querySelector('.ant-picker-calendar-header')),
      weekCells: root.querySelectorAll('.ant-picker-cell-week').length,
      selected: [...root.querySelectorAll('td.ant-picker-cell-selected')].map(cell => cell.getAttribute('title')),
      events: JSON.parse(trace?.textContent ?? '[]') as string[],
      cells
    };
  }, keys);
}

/** Uses mouse selection on empty cell results and the controls returned by headerRender. */
export async function observeCalendarRenderProducer(page: Page, full: boolean) {
  const frames = [await calendarFrame(page, dateKeys)];
  if (full) {
    // Svelte exposes aria-disabled, so Playwright must deliver the physical click explicitly.
    await page.locator(`td[title="${calendarProducerDisabled}"]`).click({ force: true });
    frames.push(await calendarFrame(page, dateKeys));

    await page.locator('td[title="2025-02-20"]').click();
    frames.push(await calendarFrame(page, dateKeys));
  }
  else {
    await page.getByRole('button', { name: 'Change mode' }).click();
    frames.push(await calendarFrame(page, monthKeys));

    await page.getByRole('button', { name: 'Change date' }).click();
    // The panel updates its own base date after the header selection.
    await page.locator('td[title="2025-03"] [data-produced-cell^="2025-03-07T08:15:00.456Z"]')
      .waitFor({ state: 'attached' });
    frames.push(await calendarFrame(page, monthKeys));
  }
  return frames;
}
