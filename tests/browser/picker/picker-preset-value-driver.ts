import type { Page } from '@playwright/test';

interface PickerPresetValueProfile {
  id: string;
  mode: 'date' | 'datetime' | 'month' | 'time';
  standalone?: boolean;
  single?: boolean;
  togglePreview?: boolean;
  controlled?: boolean;
}

export const pickerPresetValueProfiles: readonly PickerPresetValueProfile[] = [
  { id: 'date-range', mode: 'date', togglePreview: true },
  { id: 'date-range-controlled', mode: 'date', togglePreview: true, controlled: true },
  { id: 'datetime-range', mode: 'datetime', togglePreview: true },
  { id: 'month-range', mode: 'month', togglePreview: true },
  { id: 'family-clock-range', mode: 'time' },
  { id: 'standalone-clock-range', mode: 'time', standalone: true, togglePreview: true },
  { id: 'standalone-clock', mode: 'time', standalone: true, single: true, togglePreview: true }
];

export const pickerPresetValueNow = '2024-06-19T12:00:00Z';
export const pickerPresetValueInitial = [
  '2024-06-10T08:10:30.123Z', '2024-06-13T18:50:51.907Z'
] as const;
export const pickerPresetValuePairs = [
  ['2024-06-14T09:11:31.234Z', '2024-06-17T15:25:12.345Z'],
  ['2024-06-15T10:12:42.456Z', '2024-06-18T16:26:23.567Z'],
  ['2024-06-16T11:13:53.678Z', '2024-06-19T17:27:34.789Z']
] as const;
export const pickerPresetValueMonths = ['2024-08-01', '2024-09-01'] as const;
export const pickerPresetValueFormats = {
  date: 'YYYY-MM-DD', datetime: 'YYYY-MM-DD HH:mm:ss.SSS', month: 'YYYY-MM', time: 'HH:mm:ss.SSS'
};

/** Follows actual hover targets and observes when the preset changes text or publishes a value. */
export async function observePickerPresetValue(page: Page, profile: PickerPresetValueProfile) {
  const fixture = page.locator('#picker-preset-value');
  const popupSelector = '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)';
  const popup = page.locator(popupSelector);
  const preset = popup.locator('.ant-picker-presets li').getByText('Lazy window', { exact: true });
  const away = fixture.getByRole('button', { name: 'Toggle preview' });
  const editor = fixture.locator('input').first();
  const month = profile.mode === 'month';
  let eventOffset = 0;

  /** Reads editor text, focus, and any calls since the preceding observation. */
  async function frame(step: string) {
    await page.evaluate(async () => {
      for (let count = 0; count < 4; count++) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      }
    });
    const state = await fixture.evaluate((root, { popupSelector, month }) => {
      const inputs = [...root.querySelectorAll('input')];
      const visible = document.querySelector(popupSelector);
      const markers = month ? [...visible?.querySelectorAll<HTMLTableCellElement>(
        '.ant-picker-cell-range-start, .ant-picker-cell-range-end'
      ) ?? []].map(cell => cell.title) : undefined;
      return {
        fields: inputs.map(input => input.value),
        focused: inputs.findIndex(input => input === document.activeElement),
        open: Boolean(visible),
        ...(markers ? { markers } : {}),
        events: JSON.parse(root.querySelector('output')?.textContent ?? '[]') as unknown[][]
      };
    }, { popupSelector, month });
    const events = state.events.slice(eventOffset);
    eventOffset = state.events.length;
    return { step, ...state, events };
  }

  const frames = [await frame('closed')];
  await editor.click();
  await preset.waitFor({ state: 'visible' });
  frames.push(await frame('opened'));
  if (month) {
    await popup.locator('td[title="2024-05"]').first().click();
    frames.push(await frame('selected a draft month'));
  }
  if (profile.mode === 'datetime') {
    const hours = popup.locator('.ant-picker-time-panel-column').first();
    await hours.getByText('10', { exact: true }).hover();
  }
  await preset.hover();
  frames.push(await frame('hovered'));

  if (profile.togglePreview) {
    await away.evaluate((button: HTMLElement) => button.click());
    frames.push(await frame('preview disabled while hovered'));
  }
  if (month) {
    await popup.locator('td[title="2024-07"]').first().hover();
    frames.push(await frame('month hovered with preview disabled'));
    return frames;
  }

  await away.hover();
  frames.push(await frame('left'));
  await preset.hover();
  frames.push(await frame('hovered again'));

  if (profile.togglePreview) {
    await away.evaluate((button: HTMLElement) => button.click());
    frames.push(await frame('preview enabled while hovered'));
  }
  await away.hover();
  frames.push(await frame('left again'));
  await preset.evaluate((control: HTMLElement) => control.click());
  frames.push(await frame('selected'));
  await editor.click();
  frames.push(await frame('reopened'));

  if (profile.controlled) {
    await preset.hover();
    frames.push(await frame('hovered after reopening'));
    await away.evaluate((button: HTMLElement) => button.click());
    frames.push(await frame('preview disabled before owner close'));
    await fixture.getByRole('button', { name: 'Close panel' })
      .evaluate((button: HTMLElement) => button.click());
    frames.push(await frame('closed by owner'));
    await editor.click();
    frames.push(await frame('reopened after owner close'));
  }
  return frames;
}
