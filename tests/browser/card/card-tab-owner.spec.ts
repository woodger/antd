import reference from '../../reference/ant-design-card-tab-owner-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

test('Card keeps the nested owner choice until it changes or releases its key', async ({ page }) => {
  await page.goto('/card-tab-owner.html');
  const events = page.locator('#card-tab-events');
  const active = page.getByRole('tab', { selected: true });

  for (const frame of reference.react.frames) {
    const target = frame.target;
    if (target?.startsWith('#')) {
      await page.locator(target).dispatchEvent('click');
    }
    else if (target) {
      const tab = page.getByRole('tab', { name: target, exact: true });
      await tab.click();
      await expect(tab).toBeFocused();
    }

    await expect(active, frame.action).toHaveText(frame.selected);
    await expect(events, frame.action).toHaveText(JSON.stringify(frame.events));
  }
});

test('Card updates its top-level binding before notifying onTabChange', async ({ page }) => {
  await page.goto('/card-tab-owner.html?binding');
  const selected = page.getByRole('tab', { selected: true });
  await expect(selected).toHaveText('Alpha');

  await page.getByRole('tab', { name: 'Beta', exact: true }).click();

  await expect(selected).toHaveText('Beta');
  await expect(page.locator('#card-tab-events')).toHaveText(JSON.stringify([
    ['click', 'beta'], ['change', 'beta', 'beta']
  ]));
});

test('Card reads the tab default on remount after removing the nested owner', async ({ page }) => {
  await page.goto('/card-tab-owner.html');
  const tabs = page.getByRole('tab');
  const selected = page.getByRole('tab', { selected: true });
  const toggle = page.locator('#owner-toggle');
  await expect(selected).toHaveText('Alpha');

  await toggle.dispatchEvent('click');
  await expect(tabs).toHaveCount(0);
  await page.locator('#owner-release').dispatchEvent('click');
  await toggle.dispatchEvent('click');

  await expect(selected).toHaveText('Gamma');
  await expect(page.locator('#card-tab-events')).toHaveText('[]');
});
