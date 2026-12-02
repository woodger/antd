import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-menu-disclosure-reference.json' with { type: 'json' };

test.use({ viewport: source.reference.viewport, locale: 'en-US', timezoneId: 'UTC' });

/** Exercises public title, hover, and keyboard paths. */
async function activate(page: Page, action: string) {
  const rows = page.getByRole('menuitem');
  const branch = rows.filter({ hasText: /^Branch$/ });
  const leaf = rows.filter({ hasText: /^Leaf$/ });
  if (action === 'dispatch title') {
    await branch.dispatchEvent('click');
  }
  else if (action === 'hover title') {
    await branch.hover();
    await expect(leaf).toBeVisible();
  }
  else if (action === 'leave title') {
    await page.locator('#outside').hover();
    await expect(leaf).toBeHidden();
  }
  else if (action.endsWith(' branch')) {
    const key = action.slice(0, -' branch'.length);
    await branch.press(key);
  }
  else if (action === 'Escape leaf') {
    await leaf.press('Escape');
  }
  else {
    const label = new RegExp('^' + action + '$');
    await rows.filter({ hasText: label }).click();
  }
}

/** Reads visible fixture labels across submenu portals and tracks keyboard focus. */
function snapshot(page: Page, dropdown: boolean, keyboard: boolean) {
  return page.evaluate(({ dropdown, keyboard }) => {
    const rows = [...document.querySelectorAll('[role="menuitem"]')].filter(element =>
      element.textContent.trim().length > 0 && element.getClientRects().length > 0
      && getComputedStyle(element).visibility === 'visible');
    const mounted = Boolean(document.querySelector(dropdown ? '#owner-trigger' : '#owner-menu'));
    const open = rows.filter(row => row.getAttribute('aria-expanded') === 'true')
      .map(row => row.textContent.trim()).sort();
    const visible = rows.map(row => row.textContent.trim()).sort();
    const active = keyboard && rows.find(row => row.contains(document.activeElement));
    const focus = active ? active.textContent.trim() : null;
    const events = document.querySelector('#menu-disclosure-events');

    return { mounted, open, visible, focus, events: JSON.parse(events?.textContent ?? '[]') };
  }, { dropdown, keyboard });
}

for (const { scenario, initial, frames, errors } of source.profiles) {
  test('Menu discloses its branches during ' + scenario.id, async ({ page }) => {
    expect(errors).toEqual([]);
    await page.goto('/?fixture=menu-disclosure&profile=' + scenario.id);
    const readState = () => snapshot(page, Boolean(scenario.dropdown), Boolean(scenario.keyboard));
    await expect.poll(readState).toEqual(initial);

    const events: unknown[] = [...initial.events];
    for (const { action, events: next, ...state } of frames) {
      await activate(page, action);
      if (scenario.keyboard) {
        // Let deferred focus work run even when the keyboard handler removes the menu.
        await page.evaluate(() => new Promise<void>(resolve => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }));
      }
      events.push(...next);

      await expect.poll(readState).toEqual({ ...state, events });
    }
  });
}
