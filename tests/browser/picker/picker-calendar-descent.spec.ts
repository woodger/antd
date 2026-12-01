import type { Page } from '@playwright/test';
import range from '../../reference/ant-design-range-picker-calendar-descent-reference.json'
  with { type: 'json' };
import single from '../../reference/ant-design-date-picker-calendar-descent-reference.json'
  with { type: 'json' };
import { comparablePanelModeEvents } from '../date-picker-panel-mode-reference';
import type { PickerModeProfile } from '../fixtures/DatePickerPanelModeFixtures.svelte';
import { expect, test } from '../test';

const popup = '[data-picker-popup]:not([hidden]):not([inert])';
const fields = '#mode-start, #mode-end';
const clock = new Date(range.reference.now);
test.use({ viewport: { width: 1000, height: 720 }, timezoneId: 'UTC', locale: 'en-US' });

interface CalendarTrace {
  profile: PickerModeProfile;
  frames: {
    action: (string | number)[];
    active: number;
    fields: string[];
    panels: (string | null)[][];
    events: unknown[][];
    monthLimits?: { arrows: (string | boolean | null)[][]; months: string[]; };
  }[];
  errors: string[];
}

/** Mounts the picker with the fixed defaults used for the React measurements. */
async function openFixture(page: Page, profile: PickerModeProfile) {
  const query = new URLSearchParams({
    fixture: 'date-picker-panel-mode',
    profile: JSON.stringify(profile)
  });
  await page.clock.setFixedTime(clock);
  await page.goto('/?' + query);
}

/** Executes the mouse action at the same calendar level as the reference. */
async function act(page: Page, action: readonly (string | number)[]) {
  const [kind, value, panelIndex = 0] = action;
  if (kind === 'outside') {
    await page.locator('#outside').click();
    return;
  }
  if (kind === 'ok') {
    await page.locator(popup).getByRole('button', { name: 'OK', exact: true }).click();
    return;
  }
  if (typeof value !== 'string' || typeof panelIndex !== 'number') {
    throw new Error('Invalid range calendar action');
  }

  const surface = page.locator(popup);
  const panel = surface.locator('.ant-picker-panel').nth(panelIndex);
  switch (kind) {
    case 'field':
      await page.locator('#mode-' + value).click();
      break;
    case 'header':
      await panel.locator('.ant-picker-' + value + '-btn').click();
      break;
    case 'arrow':
      await panel.locator('.ant-picker-header-' + value + '-btn').click();
      break;
    case 'cell': {
      const calendar = action.length > 2 ? panel : surface;
      await calendar.locator(`td[title="${value}"] .ant-picker-cell-inner`).first().click();
      break;
    }
    case 'decade':
      await panel.getByText(value, { exact: true }).click();
      break;
    default:
      throw new Error('Unknown range calendar action ' + kind);
  }
}

/** Reads both visible calendars and all callbacks without dropping date or time fields. */
async function readFrame(page: Page, readMonthLimits: boolean, range: boolean | undefined) {
  const surface = page.locator(popup);
  const panels = await surface.locator('.ant-picker-panel').evaluateAll(nodes =>
    nodes.map(pane => {
      const levels = ['datetime', 'date', 'month', 'year', 'decade'];
      const mode = levels.find(level => pane.querySelector('.ant-picker-' + level + '-panel'));
      const header = pane.querySelector('.ant-picker-header-view')?.textContent.trim();
      return [mode ?? null, header ?? ''];
    }));
  const text = await page.locator(fields).evaluateAll(inputs => inputs.map(input =>
    input instanceof HTMLInputElement ? input.value : undefined));
  const log = await page.locator('#mode-events').textContent();
  const events: unknown[][] = JSON.parse(log ?? '[]');
  if (!range) {
    // Native scalar calendar events retain their additional source information.
    for (const event of events.filter(([name]) => name === 'calendar')) {
      expect(event[3]).toEqual({ source: 'date' });
    }
  }
  const comparable = comparablePanelModeEvents(events, range);
  const result = { panels, fields: text, events: comparable };
  if (!readMonthLimits) return result;

  const month = surface.locator('.ant-picker-month-panel');
  const arrows = await month.locator('button[class*="ant-picker-header-super-"]').evaluateAll(
    buttons => buttons.map(button => [
      button.getAttribute('aria-label'), button instanceof HTMLButtonElement && button.disabled
    ])
  );
  const months = await month.locator('td.ant-picker-cell-disabled').evaluateAll(
    cells => cells.map(cell => cell.getAttribute('title'))
  );
  return { ...result, monthLimits: { arrows, months } };
}

const traces: CalendarTrace[] = [...range.traces, ...single.traces];
for (const { profile, frames, errors } of traces) {
  const component = profile.range ? 'RangePicker' : 'DatePicker';
  test(`${component} without mode follows calendar levels for ${profile.id}`, async ({ page }) => {
    expect(errors).toEqual([]);
    await openFixture(page, {
      ...profile,
      recordConfirmation: frames.some(frame => frame.action[0] === 'ok')
    });

    const editors = page.locator(fields);
    const originals = await editors.elementHandles();
    expect(originals).toHaveLength(profile.range ? 2 : 1);
    const events: unknown[][] = [];
    let editorIndex = -1;

    try {
      for (const { action, active, fields, panels, events: stepEvents, monthLimits } of frames) {
        await test.step(action.join(' '), async () => {
          await act(page, action);
          if (!profile.range) {
            for (const event of stepEvents.filter(([name]) => name === 'calendar')) {
              expect(event[3]).toEqual({});
            }
          }
          events.push(...stepEvents);
          const comparable = comparablePanelModeEvents(events, profile.range);
          const expected = monthLimits ? { fields, panels, events: comparable, monthLimits }
            : { fields, panels, events: comparable };
          await expect.poll(() => readFrame(page, Boolean(monthLimits), profile.range))
            .toEqual(expected);

          if (active >= 0 || action[0] === 'outside') editorIndex = active;
          // Built-in Svelte calendar controls keep mouse focus in the native editor.
          for (const [index, original] of originals.entries()) {
            const editor = editors.nth(index);
            expect(await editor.evaluate((current, node) => current === node, original)).toBe(true);
            if (index === editorIndex) {
              await expect(editor).toBeFocused();
            }
            else {
              await expect(editor).not.toBeFocused();
            }
          }
        });
      }
    }
    finally {
      for (const original of originals) await original.dispose();
    }
  });
}

for (const isRange of [false, true]) {
  const component = isRange ? 'RangePicker' : 'DatePicker';
  test(`${component} keeps keyboard focus when a month advances to day selection`, async ({ page }) => {
    await openFixture(page, {
      id: 'month-keyboard', range: isRange, needConfirm: true, withoutPreview: true
    });
    const start = page.locator('#mode-start');
    const surface = page.locator(popup);
    await start.click();
    await surface.locator('.ant-picker-month-btn').first().click();
    await start.press('ArrowDown');
    const june = surface.getByRole('button', { name: '2024-06', exact: true });
    await expect(june).toBeFocused();

    await june.press('ArrowRight');
    const july = surface.getByRole('button', { name: '2024-07', exact: true });
    await expect(july).toBeFocused();
    await july.press('Enter');

    const day = surface.getByRole('button', { name: '2024-07-19', exact: true }).first();
    await expect(day).toBeFocused();
    await expect(start).toHaveValue('2024-07-19');

    await day.press('Escape');

    await expect(surface).toBeHidden();
    await expect(start).toBeFocused();
    await expect(start).toHaveValue('2024-06-15');
  });
}
