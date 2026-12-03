import type { Page } from '@playwright/test';

export interface ClockAlignmentProfile {
  name: string;
  kind: 'time' | 'time-range' | 'date' | 'range';
  initial: 'open-template' | 'panel-template' | 'selected' | 'disabled-template' | 'live-panel';
  endpoint: 'start' | 'end';
  manualMinute: number;
}

export const clockAlignmentProfiles: ClockAlignmentProfile[] = [
  { name: 'time-template', kind: 'time', initial: 'open-template', endpoint: 'start', manualMinute: 22 },
  { name: 'time-default-panel', kind: 'time', initial: 'panel-template', endpoint: 'start', manualMinute: 22 },
  { name: 'time-precise-value', kind: 'time', initial: 'selected', endpoint: 'start', manualMinute: 22 },
  { name: 'time-unavailable-template', kind: 'time', initial: 'disabled-template',
    endpoint: 'start', manualMinute: 17 },
  { name: 'time-live-panel', kind: 'time', initial: 'live-panel', endpoint: 'start', manualMinute: 22 },
  { name: 'time-range-start', kind: 'time-range', initial: 'open-template',
    endpoint: 'start', manualMinute: 22 },
  { name: 'time-range-end', kind: 'time-range', initial: 'open-template', endpoint: 'end', manualMinute: 22 },
  { name: 'datetime', kind: 'date', initial: 'open-template', endpoint: 'start', manualMinute: 22 },
  { name: 'datetime-range', kind: 'range', initial: 'open-template', endpoint: 'end', manualMinute: 22 }
];

export const alignmentClock = {
  now: '2024-09-15T12:34:56.789Z',
  start: '2024-02-29T15:16:17.123',
  end: '2024-03-01T18:19:20.456',
  midnight: '2024-02-29T00:00:00.000',
  view: { width: 1120, height: 720 }
};

const popup = '.alignment-clock';
const minute = 'ul:is([data-type="minute"], [aria-label="minute"])';
const units = ['hour', 'minute', 'second'];

/** Waits for actual scroll events before advancing the debounce clock. */
export async function observeClockAlignment(page: Page, profile: ClockAlignmentProfile, control = false) {
  await recordColumnEvents(page);
  const field = page.locator('#' + profile.endpoint);
  await field.click();
  const target = profile.endpoint === 'end' ? [18, 19, 20] : [15, 16, 17];
  if (profile.initial === 'live-panel') {
    await waitForAlignment(page, [0, 0, 0]);
    await page.locator('#advance-panel').evaluate((button: HTMLButtonElement) => button.click());
  }
  await waitForAlignment(page, target);
  const aligned = await snapshot(page);

  await page.clock.runFor(430);
  const idle = await snapshot(page);
  if (control) {
    await page.locator('#enable-scroll').evaluate((button: HTMLButtonElement) => button.click());
  }

  const manualTop = await scrollToMinute(page, profile.manualMinute);
  await page.clock.runFor(430);
  const manual = await snapshot(page);

  return { aligned, idle, manualTop, manual };
}

/** Records completed native layout updates for the physical scrollable columns. */
async function recordColumnEvents(page: Page) {
  await page.evaluate(popup => {
    document.addEventListener('scroll', event => {
      const column = event.target;
      if (column instanceof HTMLUListElement && column.closest(popup)) {
        column.dataset.lastClockScroll = String(column.scrollTop);
      }
    }, true);
  }, popup);
}

/** Observes each column's target row after the scroll event for that position. */
async function waitForAlignment(page: Page, targets: number[]) {
  await page.waitForFunction(({ popup, units, targets }) => units.every((unit, index) => {
    const column = document.querySelector<HTMLUListElement>(
      `${popup} ul:is([data-type="${unit}"], [aria-label="${unit}"])`
    );
    const first = column?.querySelector('li');
    const target = column?.querySelector<HTMLLIElement>(
      `[data-value="${targets[index]}"], [data-picker-time-value="${targets[index]}"]`
    );
    if (!column || !first || !target || column.clientHeight === 0) return false;
    const top = target.offsetTop - first.offsetTop;
    return Math.abs(column.scrollTop - top) < 1 && (top === 0
      || column.dataset.lastClockScroll === String(column.scrollTop));
  }), { popup, units, targets }, { polling: 15 });
}

/** Moves to an actual minute row and waits for the browser's scroll event. */
async function scrollToMinute(page: Page, value: number) {
  return page.locator(popup).locator(minute).evaluate(async (column, value) => {
    const first = column.querySelector('li');
    const target = column.querySelector<HTMLElement>(
      `[data-value="${value}"], [data-picker-time-value="${value}"]`
    );
    if (!first || !target) throw new Error('Missing the manual minute target');
    const top = target.offsetTop - first.offsetTop;
    if (top === column.scrollTop) throw new Error('The manual scroll must move the column');
    const scrolled = new Promise<void>(resolve => {
      column.addEventListener('scroll', () => resolve(), { once: true });
    });
    column.scrollTop = top;
    await scrolled;
    return column.scrollTop;
  }, value);
}

/** Reads the input and callback history, including hidden millisecond precision. */
async function snapshot(page: Page) {
  return page.evaluate(popup => {
    const events = document.getElementById('clock-events')?.textContent;
    if (!events) throw new Error('Missing the clock callback ledger');
    const fields = document.querySelectorAll<HTMLInputElement>('#start, #end');
    const columns = document.querySelectorAll(`${popup} ul.ant-picker-time-panel-column`);
    return {
      fields: Array.from(fields, field => field.value),
      columns: Array.from(columns, column => column.scrollTop),
      focus: document.activeElement?.id ?? '',
      events: JSON.parse(events) as unknown[][]
    };
  }, popup);
}
