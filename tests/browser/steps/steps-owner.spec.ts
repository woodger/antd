import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-steps-owner-reference.json' with { type: 'json' };

type Frame = (typeof source.profiles)[number]['frames'][number];

const itemOnlyErrors = new Set([
  'item-only/Review',
  'item-only/Space Review',
  'item-installs-handler/Enter Review'
]);
const focusAfterUpdate = new Map([
  ['item-removes-steps/Enter Review', 'After owner Steps'],
  ['compact-renumber/Space Final', 'Final'],
  ['item-drops-itself/Submit', 'Audit'],
  ['item-disables-itself/Review', 'Submit']
]);

test.use({ viewport: source.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Activates the native step button by pointer or keyboard, including disabled pointer input. */
async function activate(page: Page, action: string) {
  const root = page.locator('#owner-steps-host');
  const [key, title] = action.split(' ');
  if (key === 'Disabled') {
    await root.getByText(title, { exact: true }).click({ force: true });
  }
  else if (title) {
    await root.getByRole('button', { name: title, exact: true }).press(key);
  }
  else {
    await root.getByRole('button', { name: key, exact: true }).click();
  }
}

/** Reads the selected step, compact window and callback trace after the owner responds. */
function snapshot(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector('#owner-steps-host .ant-steps');
    const titleSelector = '.ant-steps-item-title';
    const active = [...root?.querySelectorAll('.ant-steps-item-active ' + titleSelector) ?? []]
      .map(node => node.textContent?.trim()).filter(Boolean);
    const visible = [...root?.querySelectorAll(titleSelector) ?? []]
      .map(node => node.textContent?.trim()).filter(Boolean);
    const state = document.getElementById('owner-steps-state');
    const report = document.getElementById('owner-steps-events');

    return { mounted: Boolean(root), active, visible, owner: JSON.parse(state?.textContent ?? 'null'),
      events: JSON.parse(report?.textContent ?? '[]') };
  });
}

for (const { scenario, initial, frames } of source.profiles) {
  test('Steps completes the initiating selection during ' + scenario.id, async ({ page }) => {
    await page.goto('/?fixture=steps-owner&profile=' + scenario.id);
    await expect.poll(() => snapshot(page)).toEqual(initial);

    const events: Frame['events'][number][] = [...initial.events];
    for (const { action, events: next, errors, ...state } of frames) {
      await test.step(action, async () => {
        const actionId = scenario.id + '/' + action;
        // React 6.6.8 calls an undefined handler when only item.onClick was supplied.
        const upstreamErrors = itemOnlyErrors.has(actionId)
          ? ['onClick is not a function', 'onClick is not a function'] : [];
        expect(errors).toEqual(upstreamErrors);

        await activate(page, action);
        events.push(...next);

        await expect.poll(() => snapshot(page)).toEqual({ ...state, events });
        const focused = focusAfterUpdate.get(actionId);
        if (focused) {
          await expect(page.getByRole('button', { name: focused, exact: true })).toBeFocused();
        }
      });
    }
  });
}
