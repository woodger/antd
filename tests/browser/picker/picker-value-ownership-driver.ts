import type { Page } from '@playwright/test';

export interface PickerValueOwnershipProfile {
  id: string;
  selection: 'single' | 'range' | 'multiple';
  mode: 'date' | 'datetime' | 'time';
  standalone?: boolean;
  switchSelection?: boolean;
}

export const pickerValueOwnershipProfiles: readonly PickerValueOwnershipProfile[] = [
  { id: 'date', selection: 'single', mode: 'date' },
  { id: 'date-range', selection: 'range', mode: 'date' },
  { id: 'dates', selection: 'multiple', mode: 'date' },
  { id: 'datetime', selection: 'single', mode: 'datetime' },
  { id: 'datetime-range', selection: 'range', mode: 'datetime' },
  { id: 'time', selection: 'single', mode: 'time', standalone: true },
  { id: 'time-range', selection: 'range', mode: 'time', standalone: true },
  { id: 'times', selection: 'multiple', mode: 'time', standalone: true },
  { id: 'date-time', selection: 'single', mode: 'time' },
  { id: 'date-time-range', selection: 'range', mode: 'time' },
  { id: 'date-times', selection: 'multiple', mode: 'time' },
  { id: 'release-to-multiple', selection: 'single', mode: 'date', switchSelection: true },
  { id: 'release-to-single', selection: 'multiple', mode: 'date', switchSelection: true }
];

export const pickerValueOwnershipNow = '2024-06-18T12:00:00Z';
export const pickerValueOwnershipDates = {
  default: ['2024-06-12T08:10:00', '2024-06-13T09:15:00'],
  controlled: ['2024-06-17T17:20:00', '2024-06-18T18:30:00'],
  first: ['2024-06-20T19:40:00', '2024-06-21T20:45:00'],
  second: ['2024-06-24T21:50:00', '2024-06-25T22:55:00']
} as const;
export const pickerValueOwnershipFormats = {
  date: 'YYYY-MM-DD', datetime: 'YYYY-MM-DD HH:mm', time: 'HH:mm'
} as const;

/** Exercises the same owner updates and preset actions in the two public packages. */
export async function observePickerValueOwnership(page: Page) {
  const fixture = page.locator('#picker-value-ownership');
  const editor = fixture.locator('.ant-picker');
  const popup = '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)';
  const original = await editor.locator('input').first().elementHandle();
  let eventOffset = 0;

  /** Waits for the calendar and formatted values to settle after an owner update. */
  async function readFrame(step: string) {
    await page.evaluate(async () => {
      for (let frame = 0; frame < 5; frame++) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      }
    });
    const state = await editor.evaluate((node, settings) => {
      const { original, popup } = settings;
      const multiple = node.classList.contains('ant-picker-multiple');
      const values = multiple
        ? Array.from(node.querySelectorAll('.ant-picker-selection-item-content'), tag => tag.textContent)
        : Array.from(node.querySelectorAll('input'), field => field.value);
      const ledger = document.querySelector('#picker-value-events');

      return {
        values, open: Boolean(document.querySelector(popup)),
        sameEditor: node.querySelector('input') === original,
        events: JSON.parse(ledger?.textContent || '[]') as unknown[][]
      };
    }, { original, popup });
    const events = state.events.slice(eventOffset);
    eventOffset = state.events.length;

    return { step, ...state, events };
  }

  /** Changes the owner's prop without moving focus out of the picker. */
  async function setOwner(owner: 'local' | 'empty') {
    const action = fixture.locator(`[data-value-owner="${owner}"]`);
    await action.evaluate((button: HTMLButtonElement) => button.click());
  }

  /** Opens the usual selector and selects a preset without previewing it first. */
  async function select(label: string) {
    if (!await page.locator(popup).count()) {
      await editor.click();
    }
    const preset = page.locator(popup).getByText(label, { exact: true });
    await preset.evaluate((item: HTMLElement) => item.click());
  }

  try {
    const frames = [await readFrame('controlled')];
    await select('First choice');
    frames.push(await readFrame('rejected'));
    await setOwner('local');
    frames.push(await readFrame('released'));
    await select('First choice');
    frames.push(await readFrame('local selection'));
    await setOwner('empty');
    frames.push(await readFrame('controlled empty'));
    if (!await page.locator(popup).count()) {
      await editor.click();
      await page.locator(popup).waitFor({ state: 'visible' });
    }
    await setOwner('local');
    frames.push(await readFrame('released while open'));
    await select('Second choice');
    frames.push(await readFrame('next local selection'));
    return frames;
  }
  finally {
    await original.dispose();
  }
}
