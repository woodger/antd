import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-transfer-owner-reference.json' with { type: 'json' };

type Frame = (typeof source.profiles)[number]['frames'][number];
const releaseProfile = 'select-releases-control';

test.use({ viewport: source.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Exercises the two lists by mouse or keyboard and selects removal commands from the popup. */
async function activate(page: Page, action: string) {
  const root = page.locator('#owner-transfer-host');
  const target = root.locator('.ant-transfer-section').nth(1);
  const buttons = root.locator('.ant-transfer-actions button');

  if (action === 'One way') {
    await page.getByRole('button', { name: 'One way', exact: true }).dispatchEvent('click');
  }
  else if (action === 'Select all source') {
    await root.locator('.ant-transfer-list-header input').first().click();
  }
  else if (action.startsWith('Select ')) {
    await root.getByText(action.slice('Select '.length), { exact: true }).click();
  }
  else if (action === 'Move right' || action === 'Move left') {
    await buttons.nth(action === 'Move right' ? 0 : 1).click();
  }
  else if (action === 'Space move right') {
    await buttons.first().press('Space');
  }
  else if (action === 'Next target page') {
    await target.locator('.ant-pagination-next button').click();
  }
  else if (action.startsWith('Filter target ')) {
    const query = action.slice('Filter target '.length);
    await target.locator('.ant-transfer-list-body-search-wrapper input').fill(query);
  }
  else if (action === 'Remove current page' || action === 'Remove all data') {
    await target.locator('.ant-transfer-list-header-dropdown').click();
    await page.getByRole('menuitem', { name: action, exact: true }).click();
  }
  else {
    const title = action.slice('Remove '.length);
    const row = target.locator('.ant-transfer-list-content-item').filter({
      has: page.getByText(title, { exact: true })
    });
    await row.getByRole('button', { name: 'Remove', exact: true }).click();
  }
}

/** Reports displayed and selected rows plus the owner's state and callback log. */
function snapshot(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector('#owner-transfer-host .ant-transfer');
    const lists = [...root?.querySelectorAll('.ant-transfer-section') ?? []].map(section => {
      const rows = [...section.querySelectorAll<HTMLElement>('.ant-transfer-list-content-item')];
      const checked = rows.filter(row => row.classList.contains('ant-transfer-list-content-item-checked'));
      return { rows: rows.map(row => row.title), checked: checked.map(row => row.title) };
    });
    const disabled = [...root?.querySelectorAll<HTMLButtonElement>('.ant-transfer-actions button') ?? []]
      .map(button => button.disabled);
    const owner = document.getElementById('owner-transfer-state');
    const events = document.getElementById('owner-transfer-events');

    return { mounted: Boolean(root), lists, disabled, owner: JSON.parse(owner?.textContent ?? 'null'),
      events: JSON.parse(events?.textContent ?? '[]') };
  });
}

for (const { scenario, initial, frames } of source.profiles) {
  if (scenario.id === releaseProfile) continue;

  test('Transfer retains the active request during ' + scenario.id, async ({ page }) => {
    await page.goto('/?fixture=transfer-owner&profile=' + scenario.id);
    await expect.poll(() => snapshot(page)).toEqual(initial);

    const events: Frame['events'][number][] = [...initial.events];
    for (const { action, events: next, errors, ...state } of frames) {
      expect(errors).toEqual([]);
      await test.step(action, async () => {
        await activate(page, action);
        events.push(...next);

        await expect.poll(() => snapshot(page)).toEqual({ ...state, events });
      });
    }
  });
}

test('Transfer clears local selection when the owner releases it inside onSelectChange', async ({ page }) => {
  const profile = source.profiles.find(entry => entry.scenario.id === releaseProfile);
  if (!profile) throw new Error('Missing Transfer selection release reference');
  const { initial, frames: [release] } = profile;
  expect(release.errors).toContain("Cannot read properties of undefined (reading 'filter')");

  await page.goto('/?fixture=transfer-owner&profile=' + releaseProfile);
  await expect.poll(() => snapshot(page)).toEqual(initial);

  await activate(page, release.action);

  const released = {
    ...initial,
    owner: { ...initial.owner, selected: null, revision: 1 },
    lists: initial.lists.map(list => ({ ...list, checked: [] })),
    disabled: [true, true],
    events: release.events
  };
  await expect.poll(() => snapshot(page)).toEqual(released);

  await activate(page, 'Select Beta');

  const root = page.locator('#owner-transfer-host');
  await expect(root.getByRole('checkbox', { name: 'Beta', exact: true })).toBeChecked();
  await expect(page.locator('#owner-transfer-events'))
    .toHaveText(JSON.stringify([...release.events, ['select', 1, ['b'], []]]));
});
