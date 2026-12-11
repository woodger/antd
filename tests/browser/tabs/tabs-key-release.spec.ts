import source from '../../reference/ant-design-tabs-key-release-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { readTabsRelease, runTabsReleaseAction } from './tabs-key-release-driver';

const { viewport, locale, timeZone } = source.reference;
test.use({ viewport, locale, timezoneId: timeZone });

for (const [id, profile] of Object.entries(source.profiles)) {
  test(`Tabs key release matches Ant Design during ${id}`, async ({ page }) => {
    await page.goto(`/?fixture=tabs-key-release&profile=${id}`);
    await expect.poll(() => readTabsRelease(page)).toEqual(profile.initial);

    for (const { action, ...expected } of profile.frames) {
      await runTabsReleaseAction(page, action);

      expect(await readTabsRelease(page), action).toEqual(expected);
    }
  });
}

test('Tabs preserves the focused panel and writes only the next activation to the binding', async ({
  page
}) => {
  await page.goto('/?fixture=tabs-key-release&profile=initial&binding');
  const draft = page.getByRole('textbox', { name: 'Gamma draft' });
  await draft.fill('Unsubmitted draft');
  await draft.evaluate((element: HTMLInputElement) => { element.setSelectionRange(2, 8); });
  const original = await draft.elementHandle();
  const release = page.getByRole('button', { name: 'Release active key', exact: true });

  await release.dispatchEvent('click');

  await expect(draft).toBeFocused();
  await expect(draft).toHaveValue('Unsubmitted draft');
  expect(await draft.evaluate((element, previous) => element === previous, original)).toBe(true);
  expect(await draft.evaluate((element: HTMLInputElement) =>
    [element.selectionStart, element.selectionEnd]
  )).toEqual([2, 8]);
  expect(await readTabsRelease(page)).toEqual({
    tab: 'Gamma', panel: 'Panel Gamma', ownerKey: null, events: []
  });

  await runTabsReleaseAction(page, 'Beta');

  expect(await readTabsRelease(page)).toEqual({
    tab: 'Beta', panel: 'Panel Beta', ownerKey: 'beta', events: ['beta']
  });

  await release.dispatchEvent('click');

  expect(await readTabsRelease(page)).toEqual({
    tab: 'Alpha', panel: 'Panel Alpha', ownerKey: null, events: ['beta']
  });
  await original?.dispose();
});
