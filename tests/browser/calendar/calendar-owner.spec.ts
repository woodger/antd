import type { Locator } from '@playwright/test';
import { physicalSelectOption } from '../select-physical';
import { expect, test } from '../test';
import source from '../../reference/ant-design-calendar-owner-reference.json' with { type: 'json' };

test.use({ viewport: source.reference.viewport, timezoneId: source.reference.timezone,
  locale: 'en-US' });

/** Uses the public day grid, Select header, mode switch or authored header. */
async function activate(root: Locator, { kind, target }: { kind: string; target: string }) {
  if (kind === 'cell') {
    await root.getByRole('gridcell', { name: target, exact: true }).click();
  }
  else if (kind === 'year') {
    await root.locator('.ant-picker-calendar-year-select').getByRole('combobox').click();
    await physicalSelectOption(root, { name: target, exact: true }).click();
  }
  else if (kind === 'mode') {
    await root.locator('.ant-picker-calendar-mode-switch label').filter({ hasText: target }).click();
  }
  else {
    await root.getByRole('button', { name: target, exact: true }).click();
  }
}

/** Reads the visible grid separately from the selected date shown by the header. */
function snapshot(root: Locator) {
  return root.evaluate(node => {
    const calendar = node.querySelector('.ant-picker-calendar');
    const panel = calendar?.querySelector('.ant-picker-month-panel, .ant-picker-date-panel');
    const annual = panel?.classList.contains('ant-picker-month-panel');
    const first = panel?.querySelector('td.ant-picker-cell-in-view[title]');
    const year = calendar?.querySelector<HTMLInputElement>('.ant-picker-calendar-year-select input');
    const month = calendar?.querySelector<HTMLInputElement>(
      '.ant-picker-calendar-month-select input'
    );
    const events = node.querySelector('#calendar-owner-events');

    return {
      mounted: Boolean(calendar),
      mode: panel ? annual ? 'year' : 'month' : null,
      view: first?.getAttribute('title')?.slice(0, annual ? 4 : 7) ?? null,
      selected: [...(panel?.querySelectorAll('td.ant-picker-cell-selected') ?? [])]
        .map(cell => cell.getAttribute('title')),
      header: [year?.value ?? null, month?.value ?? null],
      callbacks: JSON.parse(events?.textContent ?? '[]')
    };
  });
}

for (const { scenario, initial, frames, errors } of source.profiles) {
  test('Calendar completes the original selection during ' + scenario.id, async ({ page }) => {
    expect(errors).toEqual([]);
    await page.goto('/?fixture=calendar-owner&profile=' + scenario.id);
    const root = page.locator('#calendar-owner-fixture');
    await expect.poll(() => snapshot(root)).toEqual(initial);

    const callbacks: unknown[] = [];
    for (const { action, callbacks: next, ...state } of frames) {
      await activate(root, action);
      callbacks.push(...next);

      await expect.poll(() => snapshot(root)).toEqual({ ...state, callbacks });
    }
  });
}
