import type { Page } from '@playwright/test';

export interface PickerCurrentTimeProfile {
  id: string;
  mode: 'date' | 'datetime' | 'time';
  restrictions: 'top' | 'nested' | 'cleared';
  range?: boolean;
  standalone?: boolean;
}

export const pickerCurrentTimeProfiles: readonly PickerCurrentTimeProfile[] = [
  { id: 'datetime-range-nested', mode: 'datetime', range: true, restrictions: 'nested' },
  { id: 'datetime-range-top', mode: 'datetime', range: true, restrictions: 'top' },
  { id: 'datetime-range-cleared', mode: 'datetime', range: true, restrictions: 'cleared' },
  { id: 'datetime-single', mode: 'datetime', restrictions: 'nested' },
  { id: 'family-clock-range', mode: 'time', range: true, restrictions: 'nested' },
  { id: 'standalone-clock-range', mode: 'time', range: true, standalone: true, restrictions: 'top' },
  { id: 'date-range-today', mode: 'date', range: true, restrictions: 'top' }
];

export const pickerCurrentTimeNow = '2024-06-19T12:35:17.789Z';
export const pickerCurrentTimeDefaults = ['2024-06-19T08:10:00Z', '2024-06-19T18:50:00Z'] as const;
export const pickerCurrentTimeFormats = {
  date: 'YYYY-MM-DD', datetime: 'YYYY-MM-DD HH:mm:ss.SSS', time: 'HH:mm:ss.SSS'
};
export const pickerCurrentTimeClock = {
  showHour: true, showMinute: true, showSecond: false, showMillisecond: false,
  minuteStep: 5, secondStep: 5, millisecondStep: 100
};

/** Makes the start exercise dependent units and the end depend on the aligned start. */
export function pickerCurrentTimeRestrictions(
  _date: unknown,
  part: 'start' | 'end' = 'start',
  info?: { from?: { hour(): number; minute(): number; } | null; }
) {
  if (part === 'end') {
    const from = info?.from;
    return { disabledMinutes: () => from?.hour() === 11 && from.minute() === 25 ? [35] : [] };
  }

  return {
    disabledHours: () => [12],
    disabledMinutes: (hour: number) => hour === 11 ? [30, 35] : [],
    disabledSeconds: (hour: number, minute: number) => hour === 11 && minute === 25 ? [15] : [],
    disabledMilliseconds: (hour: number, minute: number, second: number) =>
      hour === 11 && minute === 25 && second === 10 ? [700] : []
  };
}

/** Records what the current-time button displays and publishes at each endpoint. */
export async function observePickerCurrentTime(page: Page, profile: PickerCurrentTimeProfile) {
  const fixture = page.locator('#picker-current-time');
  const popup = '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)';
  const current = '.ant-picker-now-btn, [data-picker-current]';
  const button = page.locator(popup).locator(current);
  let eventOffset = 0;

  /** Reads the active field, footer and events after the action has settled. */
  async function frame(step: string) {
    await page.evaluate(async () => {
      for (let frame = 0; frame < 5; frame++) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      }
    });
    const state = await fixture.evaluate((root, { popup, current }) => {
      const panel = document.querySelector(popup);
      const action = panel?.querySelector(current);
      const editors = [...root.querySelectorAll('input')];
      const focused = editors.findIndex(input => input === document.activeElement);
      const ledger = root.querySelector('output');

      return {
        fields: editors.map(input => input.value), focused, open: Boolean(panel),
        current: action ? {
          text: action.textContent,
          disabled: action.matches(':disabled, [aria-disabled="true"]')
        } : null,
        events: JSON.parse(ledger?.textContent ?? '[]') as unknown[][]
      };
    }, { popup, current });
    const events = state.events.slice(eventOffset);
    eventOffset = state.events.length;
    return { step, ...state, events };
  }

  await fixture.locator('input').first().click();
  await button.waitFor({ state: 'visible' });
  const frames = [await frame('opened')];
  await button.evaluate((node: HTMLElement) => node.click());
  frames.push(await frame('first current time'));
  if (profile.range) {
    await button.evaluate((node: HTMLElement) => node.click());
    frames.push(await frame('second current time'));
  }
  return frames;
}
