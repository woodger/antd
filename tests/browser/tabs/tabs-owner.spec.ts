import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-tabs-owner-reference.json' with { type: 'json' };

test.use({ viewport: source.reference.viewport, locale: 'en-US', timezoneId: 'UTC' });

/** Exercises real tab controls, including the option hidden in More. */
async function activate(page: Page, action: string) {
  if (action === 'more') {
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await expect(page.getByRole('listbox', { name: 'Hidden tabs', exact: true })).toBeVisible();
  }
  else if (action === 'last option') {
    await page.getByRole('option', { name: 'Section 12', exact: true }).click();
  }
  else if (action === 'replace') {
    await page.locator('#change-owner').dispatchEvent('click');
  }
  else if (action.includes(' ')) {
    const [key, name] = action.split(' ');
    const tab = page.getByRole('tab', { name, exact: true });
    await tab.focus();
    await page.keyboard.press(key);
  }
  else {
    await page.getByRole('tab', { name: action, exact: true }).click();
  }
}

/** Reads panel state and the controlled key visible to the semantic callback. */
function snapshot(page: Page, keyboard: boolean) {
  return page.evaluate(keyboard => {
    const root = document.querySelector('#owner-tabs');
    const tab = root?.querySelector('[role="tab"][aria-selected="true"]');
    const panel = root?.querySelector('[role="tabpanel"][aria-hidden="false"]');
    const popup = document.querySelector('[role="listbox"][aria-label="Hidden tabs"]');
    const more = Boolean(popup?.getClientRects().length && getComputedStyle(popup).visibility === 'visible');
    const ownerClass = root && [...root.classList].find(name => name.startsWith('owner-key-'));
    const focused = keyboard ? document.activeElement?.closest('[role="tab"]') : null;
    const report = document.querySelector('#tabs-owner-events');

    return {
      mounted: Boolean(root),
      tab: tab?.getAttribute('data-tabs-key') ?? null,
      panel: panel?.textContent.trim() ?? null,
      more,
      owner: ownerClass?.slice('owner-key-'.length) ?? null,
      focus: focused?.getAttribute('data-tabs-key') ?? null,
      events: JSON.parse(report?.textContent ?? '[]')
    };
  }, keyboard);
}

/** Native tab buttons activate with a MouseEvent, including on Enter and Space. */
function expectedEvents(action: string, captured: unknown[][]) {
  if (!action.startsWith('Enter ') && !action.startsWith('Space ')) {
    return captured;
  }

  return captured.map(entry => {
    if (entry[0] !== 'tab') return entry;
    expect(entry.slice(3)).toEqual(['keydown', false]);
    return [...entry.slice(0, 3), 'click', true];
  });
}

for (const { scenario, initial, frames, errors } of source.profiles) {
  test('Tabs completes the selection during ' + scenario.id, async ({ page }) => {
    expect(errors).toEqual([]);
    await page.goto('/?fixture=tabs-owner&profile=' + scenario.id);
    const readState = () => snapshot(page, Boolean(scenario.keyboard));
    await expect.poll(readState).toEqual(initial);

    const events: unknown[] = [...initial.events];
    const bindingEvents: unknown[][] = [];
    for (const { action, events: next, ...state } of frames) {
      await activate(page, action);
      events.push(...expectedEvents(action, next));

      await expect.poll(readState).toEqual({ ...state, events });
      if (scenario.owner === 'binding') {
        for (const entry of next) {
          if (entry[0] === 'change') {
            const key = entry[2];
            bindingEvents.push(['write', key], ['read', scenario.reject ? 'alpha' : key]);
          }
        }
        await expect(page.locator('#tabs-owner-binding')).toHaveText(JSON.stringify(bindingEvents));
      }
    }
  });
}
