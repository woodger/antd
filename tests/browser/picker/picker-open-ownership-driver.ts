import type { ElementHandle, Page } from '@playwright/test';
import {
  pickerValueOwnershipDates, pickerValueOwnershipFormats, pickerValueOwnershipNow
} from './picker-value-ownership-driver.ts';

export interface PickerOpenOwnershipProfile {
  id: string;
  selection: 'single' | 'range' | 'multiple';
  mode: 'date' | 'datetime' | 'time';
  transition?: 'takeover' | 'callback';
  standalone?: boolean;
  confirm?: false;
  closeRequest?: { action: 'escape' | 'outside' | 'preset'; preview: 'cell' | 'preset'; };
}

export const pickerOpenOwnershipProfiles: readonly PickerOpenOwnershipProfile[] = [
  { id: 'date', selection: 'single', mode: 'date' },
  { id: 'date-range', selection: 'range', mode: 'date' },
  { id: 'datetime', selection: 'single', mode: 'datetime' },
  { id: 'datetime-range', selection: 'range', mode: 'datetime' },
  { id: 'time', selection: 'single', mode: 'time', standalone: true },
  { id: 'time-range', selection: 'range', mode: 'time', standalone: true },
  { id: 'dates', selection: 'multiple', mode: 'date' },
  { id: 'times', selection: 'multiple', mode: 'time', standalone: true },
  { id: 'date-time', selection: 'single', mode: 'time' },
  { id: 'date-time-range', selection: 'range', mode: 'time' },
  { id: 'date-takeover', selection: 'single', mode: 'date', transition: 'takeover' },
  { id: 'time-range-takeover', selection: 'range', mode: 'time', transition: 'takeover', standalone: true },
  { id: 'datetime-release-on-close', selection: 'single', mode: 'datetime', transition: 'callback' },
  { id: 'time-release-on-close', selection: 'single', mode: 'time', transition: 'callback',
    standalone: true, confirm: false },
  { id: 'time-submit-on-release', selection: 'single', mode: 'time', standalone: true,
    confirm: false },
  { id: 'date-range-holds-cell-preview', selection: 'range', mode: 'date',
    closeRequest: { action: 'escape', preview: 'cell' } },
  { id: 'date-range-holds-preset-preview', selection: 'range', mode: 'date',
    closeRequest: { action: 'escape', preview: 'preset' } },
  { id: 'datetime-range-holds-preview-on-blur', selection: 'range', mode: 'datetime',
    closeRequest: { action: 'outside', preview: 'preset' } },
  { id: 'time-range-holds-preset-preview', selection: 'range', mode: 'time', standalone: true,
    closeRequest: { action: 'escape', preview: 'preset' } },
  { id: 'date-time-range-holds-preset-preview', selection: 'range', mode: 'time',
    closeRequest: { action: 'escape', preview: 'preset' } },
  { id: 'date-range-submits-with-preview', selection: 'range', mode: 'date',
    closeRequest: { action: 'preset', preview: 'preset' } },
  { id: 'time-holds-preset-preview', selection: 'single', mode: 'time', standalone: true,
    closeRequest: { action: 'escape', preview: 'preset' } }
];

export const pickerOpenOwnershipNow = pickerValueOwnershipNow;
export const pickerOpenOwnershipPresets = [
  pickerValueOwnershipDates.first, pickerValueOwnershipDates.second
] as const;

/** Supplies identical public inputs to the two owners. */
export function pickerOpenOwnershipOptions(profile: PickerOpenOwnershipProfile) {
  const controlled = profile.transition !== 'takeover';

  return {
    defaultOpen: controlled,
    open: controlled ? true : undefined,
    format: pickerValueOwnershipFormats[profile.mode],
    initial: pickerValueOwnershipDates.default,
    needConfirm: profile.confirm ?? true,
    showNow: false
  };
}

/** Observes actual visibility, draft settlement and node ownership after each public action. */
export async function observePickerOpenOwnership(page: Page, profile: PickerOpenOwnershipProfile) {
  const fixture = page.locator('#picker-open-ownership');
  const editor = fixture.locator('.ant-picker');
  const dropdown = '.ant-picker-dropdown';
  const panel = page.locator(`${dropdown}:not(.ant-picker-dropdown-hidden)`);
  const outside = fixture.locator('#picker-open-outside');
  const root = await editor.elementHandle();
  const field = await editor.locator('input').first().elementHandle();
  let popup: ElementHandle<Node> | undefined;
  let eventOffset = 0;

  /** Reads only the events emitted since the previous observation. */
  async function readFrame(step: string) {
    await page.evaluate(async () => {
      for (let frame = 0; frame < 6; frame++) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      }
    });
    popup ??= (await page.locator(dropdown).elementHandles())[0];

    const state = await editor.evaluate((node, settings) => {
      const { root, field, popup, dropdown } = settings;
      const surface = document.querySelector(dropdown);
      const multiple = node.classList.contains('ant-picker-multiple');
      const values = multiple
        ? Array.from(node.querySelectorAll('.ant-picker-selection-item-content'), tag => tag.textContent)
        : Array.from(node.querySelectorAll('input'), input => input.value);
      const ledger = document.getElementById('picker-open-events');
      const active = document.activeElement;
      const focus = node.contains(active) ? 'editor' : surface?.contains(active) ? 'popup'
        : active?.id === 'picker-open-outside' ? 'outside' : 'other';

      return {
        values, focus,
        open: Boolean(surface && !surface.classList.contains('ant-picker-dropdown-hidden')),
        sameEditor: node === root && node.querySelector('input') === field,
        samePanel: surface ? surface === popup : null,
        events: JSON.parse(ledger?.textContent ?? '[]') as unknown[][]
      };
    }, { root, field, popup, dropdown });
    const events = state.events.slice(eventOffset);
    eventOffset = state.events.length;

    return { step, ...state, events };
  }

  /** Updates the owner's prop while preserving the current browser focus. */
  async function setOwner(next: 'close' | 'release') {
    const action = fixture.locator(`[data-open-owner="${next}"]`);
    await action.evaluate((button: HTMLButtonElement) => button.click());
  }

  /** Selects a valid date or hour in the panel without confirming it. */
  async function editDraft() {
    if (profile.mode === 'time') {
      const hours = panel.locator('ul[data-type="hour"], ul[aria-label="hour"]');
      const cell = hours.locator('li[data-value="7"]');
      await cell.evaluate((row: HTMLElement) => (row.querySelector('button') ?? row).click());
    }
    else {
      const day = panel.locator('td[title="2024-06-10"]').first();
      await day.evaluate((cell: HTMLElement) => (cell.querySelector('button') ?? cell).click());
    }
  }

  /** Keeps the owner open for the request, then closes it by changing the prop. */
  async function observeRejectedClose(
    request: NonNullable<PickerOpenOwnershipProfile['closeRequest']>
  ) {
    const preset = panel.getByText('Ownership preset', { exact: true });
    await editor.locator('input').first().click();
    if (request.preview === 'cell') {
      await panel.locator('td[title="2024-06-11"]').first().hover();
    }
    else {
      await preset.hover();
    }

    const previewed = await readFrame('previewed');
    if (request.action === 'outside') {
      await fixture.locator('[data-open-owner="freeze-preview"]')
        .evaluate((button: HTMLButtonElement) => button.click());
      await outside.click();
    }
    else if (request.action === 'preset') {
      await preset.evaluate((control: HTMLElement) => control.click());
    }
    else {
      await page.keyboard.press('Escape');
    }

    const rejected = await readFrame('rejected close');
    await setOwner('close');
    return [previewed, rejected, await readFrame('owner closed')];
  }

  try {
    const frames = [await readFrame('initial')];
    if (profile.closeRequest) {
      frames.push(...await observeRejectedClose(profile.closeRequest));
    }
    else if (profile.transition === 'takeover') {
      await editor.click();
      frames.push(await readFrame('local open'));
      await setOwner('close');
      frames.push(await readFrame('owner closed'));
      await editor.click();
      frames.push(await readFrame('rejected opening'));
    }
    else {
      await editor.click();
      await editDraft();
      frames.push(await readFrame('edited'));
    }

    if (profile.transition === 'callback') {
      await outside.click();
    }
    else {
      await setOwner('release');
    }
    frames.push(await readFrame('released'));
    await editor.click();
    frames.push(await readFrame('local reopening'));
    await outside.click();
    frames.push(await readFrame('local close'));

    return frames;
  }
  finally {
    await root.dispose();
    await field.dispose();
    await popup?.dispose();
  }
}
