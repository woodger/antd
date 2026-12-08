import { expect, test } from '../test';
import reference from '../fixtures/ant-design-dropdown-anchor-options-reference.json'
  with { type: 'json' };
import { dropdownAnchorProfiles, observeDropdownAnchor } from './dropdown-anchor-options-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const profile of dropdownAnchorProfiles) {
  test(`Dropdown matches the source anchor options for ${profile}`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/dropdown-anchor-options.client.ts' });

    const frames = await observeDropdownAnchor(page, profile);
    expect(frames).toEqual(reference.cases[profile]);
  });
}

test('Dropdown releases a popup removed by its own alignment callback', async ({ page }) => {
  await page.goto('/select-components-hydration.html?profile=click-point-stretch&unmount');
  await page.addScriptTag({ type: 'module', url: '/dropdown-anchor-options.client.ts' });
  const trigger = page.locator('#dropdown-anchor-button');
  const calls = page.locator('#dropdown-anchor-calls');
  await trigger.click();
  await expect.poll(async () => Number(await calls.textContent())).toBeGreaterThan(0);
  await expect(page.locator('.dropdown-anchor-probe')).toBeVisible();

  await page.locator('#dropdown-anchor-grow').dispatchEvent('click');
  await expect(trigger).toHaveCount(0);
  await expect(page.locator('.dropdown-anchor-probe')).toHaveCount(0);

  const stopped = await calls.textContent();
  await page.evaluate(async () => {
    window.dispatchEvent(new Event('resize'));
    await new Promise(resolve => requestAnimationFrame(resolve));
    await new Promise(resolve => requestAnimationFrame(resolve));
  });
  await expect(calls).toHaveText(stopped ?? '');
});
