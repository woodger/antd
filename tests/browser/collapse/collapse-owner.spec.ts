import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-collapse-owner-reference.json' with { type: 'json' };

const controls = new Map(Object.entries(source.controls));
test.use({ viewport: source.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Exercises owner changes without moving focus and activates real panel controls. */
async function activate(page: Page, action: string) {
  const control = controls.get(action);
  if (control) {
    await page.locator(control).dispatchEvent('click');
    return;
  }

  const keyboard = action.startsWith('Enter ');
  const name = keyboard ? action.slice('Enter '.length) : action;
  const header = page.locator('#owner-collapse').getByRole('button', { name, exact: true });
  if (keyboard) await header.press('Enter');
  else await header.click();
}

/** Reads visible disclosure state and the owner input seen by classNames. */
function snapshot(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector('#owner-collapse');
    const open = [...root?.querySelectorAll('[aria-expanded="true"]') ?? []]
      .map(node => node.textContent.trim());
    const className = root && [...root.classList].find(name => name.startsWith('owner-keys-'));
    const input = className ? decodeURIComponent(className.slice('owner-keys-'.length)) : null;
    const report = document.querySelector('#collapse-owner-events');

    return { mounted: Boolean(root), open, input, events: JSON.parse(report?.textContent ?? '[]') };
  });
}

for (const { scenario, initial, frames, errors } of source.profiles) {
  test('Collapse keeps the owner and callback sequence during ' + scenario.id, async ({ page }) => {
    expect(errors).toEqual([]);
    await page.goto('/?fixture=collapse-owner&profile=' + scenario.id);
    await expect.poll(() => snapshot(page)).toEqual(initial);

    const events: unknown[] = [...initial.events];
    const bindingEvents: unknown[][] = [];
    for (const { action, events: next, ...state } of frames) {
      await activate(page, action);
      events.push(...next);

      await expect.poll(() => snapshot(page)).toEqual({ ...state, events });
      if (scenario.owner === 'binding') {
        for (const entry of next) {
          if (entry[0] === 'change') {
            const keys = entry[2];
            bindingEvents.push(['write', keys], ['read', scenario.reject ? scenario.initial : keys]);
          }
        }
        await expect(page.locator('#collapse-owner-binding')).toHaveText(JSON.stringify(bindingEvents));
      }
    }
  });
}

test('Collapse honors a binding that keeps the released key undefined', async ({ page }) => {
  await page.goto('/?fixture=collapse-owner&profile=binding-external-clear&reject-binding');
  await activate(page, 'release');
  await expect.poll(() => snapshot(page)).toEqual({
    mounted: true, open: [], input: 'none', events: []
  });

  await activate(page, 'Alpha');

  await expect.poll(() => snapshot(page)).toEqual({
    mounted: true, open: [], input: 'none', events: [['change', 0, ['alpha']], ['item', 0, 'alpha']]
  });
  const bindingEvents = [['write', ['alpha']], ['read', null]];
  await expect(page.locator('#collapse-owner-binding')).toHaveText(JSON.stringify(bindingEvents));
});
