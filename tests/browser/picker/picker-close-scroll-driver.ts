import type { Page } from '@playwright/test';

interface CloseScrollProfile {
  kind: 'date' | 'range' | 'time' | 'time-range';
  endpoint: 'start' | 'end';
  gesture: 'same-task' | 'leave' | 'interrupt';
}

const pickers = [
  { kind: 'date', endpoint: 'start' }, { kind: 'range', endpoint: 'end' },
  { kind: 'time', endpoint: 'start' }, { kind: 'time-range', endpoint: 'end' }
] as const;

export const pickerCloseScrollProfiles: CloseScrollProfile[] = pickers.flatMap(picker => [
  { ...picker, gesture: 'same-task' },
  { ...picker, gesture: 'leave' },
  { ...picker, gesture: 'interrupt' }
]);

export const popupSelector = '.lifetime-audit';
const columnSelector = 'ul:is([data-type="minute"], [aria-label="minute"])';
const closeSelector = '[data-reopen-action="close"]';
const leaveClass = 'audit-scroll-exit-leave-active';
const leaveCss = `
@keyframes auditScrollExit {
  from { opacity: 1; }
  to { opacity: .5; }
}
.${leaveClass} { animation: auditScrollExit 10s linear; }
`;
const now = Date.parse('2024-06-19T16:20:30Z');

/** Runs the same public open, scroll, and close steps with a controlled debounce clock. */
export async function observePickerCloseScroll(page: Page, profile: CloseScrollProfile) {
  const editor = page.locator('#' + profile.endpoint);
  const popup = page.locator(popupSelector);
  const close = page.locator(closeSelector);
  await editor.waitFor({ state: 'attached' });
  await page.addStyleTag({ content: leaveCss });
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1_000);
  await pressEditor(page, profile.endpoint);
  await page.clock.runFor(500);
  const first = await readFrame(page, profile);

  const moved = await moveMinute(page, 37, profile.gesture === 'same-task');

  if (profile.gesture !== 'same-task') {
    await page.clock.runFor(48);
    await close.evaluate((button: HTMLButtonElement) => button.click());
  }
  await page.clock.runFor(128);
  const closing = await readFrame(page, profile);

  if (profile.gesture === 'interrupt') {
    await pressEditor(page, profile.endpoint);
  }
  await page.clock.runFor(420);
  const settled = await readFrame(page, profile);

  if (profile.gesture !== 'interrupt') {
    if (profile.gesture === 'leave') {
      await popup.dispatchEvent('animationend');
      await page.clock.runFor(64);
    }
    await pressEditor(page, profile.endpoint);
    await page.clock.runFor(500);
  }
  const reopened = await readFrame(page, profile);
  if (profile.gesture === 'same-task') {
    return { first, moved, closing, settled, reopened };
  }

  await page.locator(popupSelector).locator(columnSelector).dispatchEvent('scroll');
  await page.clock.runFor(380);
  const samePosition = await readFrame(page, profile);
  await moveMinute(page, 42);
  await page.clock.runFor(420);
  const newScroll = await readFrame(page, profile);

  return { first, moved, closing, settled, reopened, samePosition, newScroll };
}

/** Positions a real column at a chosen row and can close the owner in the same task. */
async function moveMinute(page: Page, minute: number, closeInTask = false) {
  return page.locator(popupSelector).locator(columnSelector).evaluate(async (column, options) => {
    const first = column.querySelector('li');
    const { minute, closeInTask, closeSelector } = options;
    const row = column.querySelector<HTMLElement>(
      `[data-value="${minute}"], [data-picker-time-value="${minute}"]`
    );
    if (!first || !row) throw new Error('Missing the requested clock row');
    const position = row.offsetTop - first.offsetTop;

    if (closeInTask) {
      const button = document.querySelector<HTMLButtonElement>(closeSelector);
      if (!button) throw new Error('Missing the owner close button');
      column.scrollTop = position;
      const top = column.scrollTop;
      button.click();
      return top;
    }

    if (column.scrollTop === position) throw new Error('The manual scroll must move the column');
    const scrolled = new Promise<void>(resolve => {
      column.addEventListener('scroll', () => resolve(), { once: true });
    });
    column.scrollTop = position;
    await scrolled;
    return column.scrollTop;
  }, { minute, closeInTask, closeSelector });
}

/** Clicks the editor while the page clock is paused and actionability frames do not advance. */
async function pressEditor(page: Page, endpoint: string) {
  const box = await page.locator('#' + endpoint).boundingBox();
  if (!box) throw new Error('The picker editor must be visible');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/** Captures the painted column, editors, and callbacks without reading implementation state. */
async function readFrame(page: Page, profile: CloseScrollProfile) {
  return page.evaluate(({ popupSelector, columnSelector, leaveClass, endpoint }) => {
    const popup = document.querySelector<HTMLElement>(popupSelector);
    const column = popup?.querySelector<HTMLElement>(columnSelector);
    const input = document.getElementById(endpoint);
    const events = document.getElementById('picker-reopen-scroll-events')?.textContent;
    if (!events) throw new Error('Missing the picker scroll callback record');

    return {
      phase: popup?.classList.contains(leaveClass) ? 'leave' : null,
      top: column?.getClientRects().length ? column.scrollTop : null,
      focused: input === document.activeElement,
      fields: Array.from(document.querySelectorAll<HTMLInputElement>('#start, #end'), node => node.value),
      events: JSON.parse(events) as unknown[][]
    };
  }, { popupSelector, columnSelector, leaveClass, endpoint: profile.endpoint });
}
