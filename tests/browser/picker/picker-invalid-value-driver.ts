import type { Page } from '@playwright/test';

export interface PickerInvalidValueProfile {
  id: string;
  invalid?: 'start' | 'end';
  range?: boolean;
  clock?: boolean;
  datetime?: boolean;
  multiple?: boolean;
  picker?: 'week' | 'month';
  emptyEnd?: boolean;
  disabledStart?: boolean;
  customFormat?: 'label' | 'empty';
  readOnly?: boolean;
  excludeCandidate?: boolean;
  generated?: boolean;
  recover?: boolean;
  replaceValue?: boolean;
  unmount?: boolean;
  unpinned?: boolean;
}

export const pickerInvalidValueProfiles: readonly PickerInvalidValueProfile[] = [
  { id: 'valid-range', range: true },
  { id: 'range-start', range: true, invalid: 'start' },
  { id: 'range-start-unpinned', range: true, invalid: 'start', unpinned: true, recover: true },
  { id: 'range-end', range: true, invalid: 'end', recover: true },
  { id: 'range-empty-end', range: true, invalid: 'start', emptyEnd: true },
  { id: 'range-disabled-start', range: true, invalid: 'start', disabledStart: true },
  { id: 'datetime-range', range: true, invalid: 'end', datetime: true },
  { id: 'week-range', range: true, invalid: 'end', picker: 'week' },
  { id: 'clock-range', range: true, invalid: 'end', clock: true },
  { id: 'range-custom-format', range: true, invalid: 'start', customFormat: 'label' },
  { id: 'range-read-only', range: true, invalid: 'end', readOnly: true, recover: true },
  { id: 'range-empty-format', range: true, invalid: 'start', customFormat: 'empty', recover: true },
  { id: 'month-range-format', range: true, invalid: 'end', picker: 'month', customFormat: 'label' },
  { id: 'range-excluded-value', range: true, excludeCandidate: true, readOnly: true, replaceValue: true },
  { id: 'range-unmount', range: true, invalid: 'end', unmount: true },
  { id: 'range-replace-value', range: true, invalid: 'end', replaceValue: true },
  { id: 'generated-range', range: true, invalid: 'end', generated: true },
  { id: 'single-date', invalid: 'start' },
  { id: 'single-date-unpinned', invalid: 'start', unpinned: true, recover: true },
  { id: 'single-read-only', invalid: 'start', readOnly: true, recover: true },
  { id: 'single-custom-format', invalid: 'start', customFormat: 'label', recover: true },
  { id: 'single-empty-format', invalid: 'start', customFormat: 'empty', recover: true },
  { id: 'single-excluded-value', excludeCandidate: true, readOnly: true, replaceValue: true },
  { id: 'single-clock', invalid: 'start', clock: true },
  { id: 'multiple-date', invalid: 'start', multiple: true },
  { id: 'multiple-clock', invalid: 'start', multiple: true, clock: true }
];

/** Measures the displayed values, draft callbacks, and the confirmation button. */
export function readInvalidPickerValue(page: Page) {
  return page.evaluate(() => {
    const host = document.getElementById('invalid-picker-host');
    const inputs = host?.querySelectorAll('input') ?? [];
    const tags = host?.querySelectorAll('.ant-picker-selection-item-content') ?? [];
    const popup = document.querySelector(
      '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden):not([hidden]):not([inert])'
    );
    const confirmation = popup?.querySelector<HTMLButtonElement>('.ant-picker-ok button');
    const ledger = document.getElementById('invalid-picker-events');
    const cells = Array.from(popup?.querySelectorAll('td.ant-picker-cell[title]') ?? []);

    return {
      fields: Array.from(inputs, input => input.value),
      readOnly: Array.from(inputs, input => input.readOnly),
      invalid: Array.from(inputs, input => input.getAttribute('aria-invalid') === 'true'),
      tags: Array.from(tags, tag => tag.textContent),
      open: Boolean(popup?.getClientRects().length),
      mounted: host !== null,
      confirmDisabled: confirmation?.disabled ?? null,
      calendarCells: cells.length,
      invalidCells: cells.filter(cell => cell.getAttribute('title') === 'Invalid Date').length,
      invalidConstraints: Number(ledger?.dataset.invalidConstraints ?? 0),
      events: JSON.parse(ledger?.textContent ?? '[]')
    };
  });
}

/** Captures an invalid preset, a subsequent valid choice, or a controlled replacement. */
export async function observeInvalidPickerValue(page: Page, profile: PickerInvalidValueProfile) {
  const labels = profile.replaceValue ? ['Replace value'] : profile.recover
    ? ['Use preset', 'Use valid preset'] : ['Use preset'];
  const frames = [];

  for (const label of labels) {
    await page.getByText(label, { exact: true }).click();
    await page.evaluate(async () => {
      for (let frame = 0; frame < 3; frame++) {
        await new Promise(requestAnimationFrame);
      }
    });
    frames.push(await readInvalidPickerValue(page));
  }

  return frames;
}
