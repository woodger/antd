import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-picker-header-bounds-reference.json'
  with { type: 'json' };

const surface = '[data-picker-popup]:not([hidden]):not([inert])';
const headers = surface + ' .ant-picker-header:has(> .ant-picker-header-super-prev-btn)';
const fields = '#picker-bounds-fixture .ant-picker-input input';
const clock = new Date(source.reference.clock);
test.use({ viewport: source.reference.viewport, locale: 'en-US', timezoneId: 'UTC' });

/** Opens the built public picker for the requested range of available panels. */
async function open(page: Page, profile: object) {
  await page.clock.setFixedTime(clock);
  const query = new URLSearchParams({ fixture: 'picker-header-bounds', profile: JSON.stringify(profile) });
  await page.goto('/?' + query);
  await expect(page.locator(headers).first()).toBeVisible();
}

/** Reads titles, both sides of linked panels, and the argument list for each callback. */
function snapshot(page: Page) {
  return page.evaluate(({ headers, fields }) => ({
    panels: [...document.querySelectorAll(headers)].map(header => ({
      title: header.querySelector('.ant-picker-header-view')?.textContent?.trim(),
      arrows: [...header.querySelectorAll<HTMLButtonElement>(':scope > button')].map(button => {
        const key = [...button.classList].find(name => /^ant-picker-header-.+-btn$/.test(name));
        return [key, button.disabled, getComputedStyle(button).visibility !== 'hidden',
          button.classList.contains(key + '-disabled')];
      })
    })),
    fields: [...document.querySelectorAll<HTMLInputElement>(fields)].map(input => input.value),
    callbacks: JSON.parse(document.querySelector('#picker-bounds-callbacks')?.textContent ?? '[]')
  }), { headers, fields });
}

/** Advances the same visible panel as the reference, including a click on a disabled button. */
async function act(page: Page, action: string) {
  if (action === 'update') {
    await page.getByRole('button', { name: 'Update bounds', exact: true }).dispatchEvent('click');
    return;
  }
  if (action === 'year' || action === 'decade') {
    await page.locator(headers).first().locator(`.ant-picker-${action}-btn`).click();
    return;
  }

  const [index, arrow] = action.split(':');
  const button = page.locator(headers).nth(Number(index)).locator(`.ant-picker-header-${arrow}-btn`);
  if (await button.isDisabled()) {
    await button.evaluate((node: HTMLButtonElement) => node.click());
  }
  else {
    await button.click();
  }
}

/** Native range events retain two entries when the React array stops at the active endpoint. */
function rangeCallbacks(events: unknown[][]) {
  return events.map(event => {
    const [kind, values, mode] = event;
    if (kind === 'panel' && Array.isArray(values) && values.length === 1) {
      return [kind, [values[0], null], mode];
    }
    return event;
  });
}

for (const { profile, initial, frames, errors } of source.cases) {
  test('Calendar navigation respects Ant Design bounds for ' + profile.id, async ({ page }) => {
    await open(page, profile);
    expect(errors).toEqual([]);
    await expect.poll(() => snapshot(page)).toEqual(initial);

    const callbacks: unknown[][] = [...initial.callbacks];
    for (const { action, callbacks: step, ...state } of frames) {
      await act(page, action);
      callbacks.push(...('range' in profile && profile.range ? rangeCallbacks(step) : step));
      await expect.poll(() => snapshot(page), { message: profile.id + ' ' + action })
        .toEqual({ ...state, callbacks });
    }
  });
}

for (const [range, month, date, arrow, pageKey, insideArrow, insideDate] of [
  [false, '2024-02', '2024-02-08', 'ArrowLeft', 'PageUp', 'ArrowRight', '2024-02-09'],
  [true, '2024-03', '2024-03-12', 'ArrowRight', 'PageDown', 'ArrowLeft', '2024-03-11']
] as const) {
  test(`Calendar keyboard focus stops at the ${range ? 'maximum' : 'minimum'} date`, async ({ page }) => {
    await open(page, { range, view: '2024-02-08', min: '2024-02-08', max: '2024-03-12' });
    const grid = page.locator(surface).getByRole('grid', { name: month, exact: true });
    const cell = grid.locator(`button[data-picker-date="${date}"]`);
    await cell.focus();
    const initial = await snapshot(page);

    for (const key of [arrow, pageKey, 'Shift+' + pageKey]) {
      await page.keyboard.press(key);
      await expect(cell).toBeFocused();
      expect(await snapshot(page)).toEqual(initial);
    }

    await page.keyboard.press(insideArrow);
    await expect(grid.locator(`button[data-picker-date="${insideDate}"]`)).toBeFocused();
    expect((await snapshot(page)).fields).toEqual(initial.fields);
  });
}
