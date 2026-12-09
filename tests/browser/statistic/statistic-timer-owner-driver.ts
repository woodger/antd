// Measures a countdown through a synchronous update during its last tick.
import type { Page } from '@playwright/test';

export const timerOwnerProfiles = [
  'plain', 'replace-at-finish', 'remove-handler-at-finish', 'add-handler-at-finish',
  'replace-before-finish', 'retarget', 'unmount'
] as const;
export type TimerOwnerEvent = ['change', number, number] | ['finish', number];

const clockStart = Date.UTC(2026, 0, 1);
const mountedAt = clockStart + 1000;
export const timerOwnerDeadline = mountedAt + 48;
export const timerOwnerNextDeadline = mountedAt + 176;

/** Freezes time before mounting so both implementations see the same initial time and ticks. */
export async function freezeTimerOwnerClock(page: Page) {
  const start = new Date(clockStart);
  const paused = new Date(mountedAt);
  await page.clock.install({ time: start });
  await page.clock.pauseAt(paused);
}

/** Reads the initial state, the end of the first deadline, and any replacement timer's end. */
export async function observeTimerOwner(page: Page) {
  /** Collects the rendered duration and complete callback sequence at the current clock time. */
  function state() {
    return page.evaluate(() => {
      const owner = document.getElementById('timer-owner-fixture');
      const duration = owner?.querySelector('.ant-statistic-content-value');
      const log = document.getElementById('timer-owner-events');

      return {
        revision: Number(owner?.dataset.revision),
        value: duration?.textContent ?? null,
        events: JSON.parse(log?.textContent ?? 'null') as TimerOwnerEvent[]
      };
    });
  }

  await page.getByText('048', { exact: true }).waitFor();
  const initial = await state();
  await page.clock.runFor(96);
  const expired = await state();
  await page.clock.runFor(128);
  const settled = await state();

  return { initial, expired, settled };
}
