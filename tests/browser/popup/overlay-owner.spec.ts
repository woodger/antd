import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-overlay-owner-reference.json'
  with { type: 'json' };

test.use({ viewport: source.reference.viewport, locale: 'en-US' });

/** Uses the trigger and confirmation buttons, with external controls for asynchronous work. */
async function activate(page: Page, action: string) {
  const trigger = page.getByRole('button', { name: 'Trigger', exact: true });
  const card = page.locator('.overlay-owner-popup:visible');
  if (action === 'trigger') {
    await trigger.click();
  }
  else if (action === 'confirm' || action === 'cancel') {
    const name = action === 'confirm' ? 'Confirm' : 'Cancel';
    await card.getByRole('button', { name, exact: true }).click();
  }
  else if (action === 'hover-replace') {
    await trigger.hover();
    await page.locator('#replace-listener').dispatchEvent('click');
  }
  else {
    const control = action === 'replace' ? '#replace-listener' : '#resolve-confirmation';
    await page.locator(control).dispatchEvent('click');
  }
}

/** Reads mount and visibility from the DOM with the complete public callback sequence. */
function snapshot(page: Page) {
  return page.evaluate(() => {
    const visible = [...document.querySelectorAll('.overlay-owner-popup')].some(
      element => element.getClientRects().length > 0
        && getComputedStyle(element).visibility !== 'hidden'
    );
    const events = document.querySelector('#overlay-owner-events');

    return {
      mounted: Boolean(document.querySelector('#owner-trigger')),
      visible,
      events: JSON.parse(events?.textContent ?? '[]')
    };
  });
}

/** Svelte reports visibility completion after tick, including a synchronous owner update. */
function expectedEvents(profile: string, action: string, captured: unknown[][]) {
  if (profile === 'popconfirm-cancel-replace' && action === 'cancel') {
    const [request, completion, ...buttonCallbacks] = captured;
    expect(completion).toEqual(['after', false]);
    return [request, ...buttonCallbacks, completion];
  }

  return captured;
}

for (const { scenario, initial, frames, errors } of source.profiles) {
  test('Overlays complete the original request during ' + scenario.id, async ({ page }) => {
    expect(errors).toEqual([]);
    await page.goto('/?fixture=overlay-owner&profile=' + scenario.id);
    await expect.poll(() => snapshot(page)).toEqual(initial);

    const events: unknown[] = [...initial.events];
    for (const { action, events: next, ...state } of frames) {
      await activate(page, action);
      events.push(...expectedEvents(scenario.id, action, next));

      await expect.poll(() => snapshot(page)).toEqual({ ...state, events });
    }
  });
}
