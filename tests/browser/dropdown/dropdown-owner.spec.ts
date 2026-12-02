import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-dropdown-owner-reference.json' with { type: 'json' };

test.use({ viewport: source.reference.viewport, locale: 'en-US', timezoneId: 'UTC' });

/** Uses real menu clicks and replaces the delayed listener without moving the pointer. */
async function activate(page: Page, action: string) {
  const trigger = page.getByRole('button', { name: 'Trigger', exact: true });
  if (action === 'trigger') {
    await trigger.click();
  }
  else if (action === 'hover-replace') {
    await trigger.hover();
    await page.locator('#change-listener').dispatchEvent('click');
  }
  else {
    await page.getByRole('menuitem', { name: action, exact: true }).click();
  }
}

/** Includes only selection that can be seen and reads the full callback timeline. */
function snapshot(page: Page, standalone: boolean) {
  return page.evaluate(standalone => {
    const popup = document.querySelector('.dropdown-owner-popup');
    const visible = Boolean(popup?.getClientRects().length
      && getComputedStyle(popup).visibility !== 'hidden');
    const owner = document.querySelector(standalone ? '#owner-menu' : '#owner-trigger');
    const events = document.querySelector('#dropdown-owner-events');
    const selection = standalone || visible
      ? [...document.querySelectorAll('.ant-menu-item-selected, .ant-dropdown-menu-item-selected')]
        .filter(element => element.getClientRects().length > 0)
        .map(element => element.getAttribute('data-owner-item')) : [];

    return { mounted: Boolean(owner), visible, selection, events: JSON.parse(events?.textContent ?? '[]') };
  }, standalone);
}

for (const { scenario, initial, frames, errors } of source.profiles) {
  test('Dropdown and Menu complete owner updates during ' + scenario.id, async ({ page }) => {
    expect(errors).toEqual([]);
    await page.goto('/?fixture=dropdown-owner&profile=' + scenario.id);
    const readState = () => snapshot(page, Boolean(scenario.standalone));
    await expect.poll(readState).toEqual(initial);

    const events: unknown[] = [...initial.events];
    for (const { action, events: next, ...state } of frames) {
      await activate(page, action);
      events.push(...next);

      await expect.poll(readState).toEqual({ ...state, events });
    }
  });
}
