import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-rate-owner-reference.json' with { type: 'json' };

type EventLog = (string | number | boolean | null)[][];

test.use({ viewport: source.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Moves the pointer within the original star before clicking, and uses native key dispatch. */
async function activate(page: Page, action: string) {
  const root = page.locator('#owner-rate-host .ant-rate');
  if (action.startsWith('Hover ')) {
    const [, star, fraction] = action.split(' ');
    const item = root.locator('.ant-rate-star').nth(Number(star) - 1);
    await item.scrollIntoViewIfNeeded();
    const box = await item.boundingBox();
    if (!box) throw new Error('Missing star geometry');
    await page.mouse.move(box.x + box.width * Number(fraction), box.y + box.height / 2);
  }
  else if (action === 'Click') {
    await page.mouse.down();
    await page.mouse.up();
  }
  else if (action === 'Leave') {
    await page.getByRole('button', { name: 'After owner Rate', exact: true }).hover();
  }
  else if (action === 'Focus ref' || action === 'Blur ref') {
    await page.getByRole('button', { name: action, exact: true }).dispatchEvent('click');
  }
  else if (action.startsWith('Enter ')) {
    const index = Number(action.slice('Enter '.length)) - 1;
    await root.getByRole('radio').nth(index).press('Enter');
  }
  else await root.press(action);
}

/** Reads displayed values and focus after the event and any synchronous owner update. */
function snapshot(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector('#owner-rate-host .ant-rate');
    const count = (selector: string) => root?.querySelectorAll(selector).length ?? 0;
    const owner = document.getElementById('owner-rate-state');
    const report = document.getElementById('owner-rate-events');

    return { mounted: Boolean(root), full: count('.ant-rate-star-full'),
      half: count('.ant-rate-star-half'), checked: count('[aria-checked="true"]'),
      count: count('.ant-rate-star'), rootFocused: root === document.activeElement,
      owner: JSON.parse(owner?.textContent ?? 'null'), events: JSON.parse(report?.textContent ?? '[]') };
  });
}

for (const { scenario, initial, frames } of source.profiles) {
  test('Rate completes the originating callbacks during ' + scenario.id, async ({ page }) => {
    await page.goto('/?fixture=rate-owner&profile=' + scenario.id);
    await expect.poll(() => snapshot(page)).toEqual(initial);

    const events: EventLog = [...initial.events];
    const nativeEvents: EventLog = [];
    for (const { action, errors, events: next, ...state } of frames) {
      expect(errors).toEqual([]);
      await test.step(action, async () => {
        await activate(page, action);
        for (const entry of next) {
          const [kind, revision, key, prevented, tag] = entry;
          if (kind === 'key') {
            // The native button suppresses its own Enter click after the explicit selection.
            const defaultPrevented = key === 'Enter' || prevented;
            events.push(['key', revision, key, defaultPrevented, tag]);
            nativeEvents.push(['key', revision, true, defaultPrevented, tag]);
          }
          else {
            events.push(entry);
            if (kind === 'leave') nativeEvents.push(['leave', revision, true, key]);
          }
        }

        await expect.poll(() => snapshot(page)).toEqual({ ...state, events });
        await expect(page.locator('#owner-rate-native-events')).toHaveText(JSON.stringify(nativeEvents));
      });
    }
  });
}

test('Rate publishes one full rating from native Space through a synchronous hover callback', async ({ page }) => {
  await page.goto('/?fixture=rate-owner&profile=hover-replaces-change');
  const root = page.locator('#owner-rate-host .ant-rate');

  await root.getByRole('radio', { name: '3', exact: true }).press('Space');

  await expect(root.locator('.ant-rate-star-full')).toHaveCount(3);
  const events = [['key', 0, ' ', false, 'UL'], ['hover', 0, null], ['change', 0, 3]];
  await expect(page.locator('#owner-rate-events')).toHaveText(JSON.stringify(events));
});
