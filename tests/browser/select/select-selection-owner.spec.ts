import observation from '../../reference/ant-design-select-selection-owner-observation.json'
  with { type: 'json' };
import closeObservation from '../../reference/ant-design-select-unmount-close-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' });

for (const { profile, events } of observation.react) {
  test(`keeps Select callback props during a synchronous owner update for ${profile}`, async ({
    page
  }) => {
    const query = new URLSearchParams({ profile });
    await page.goto('/select-selection-owner.html?' + query);
    const editor = page.locator('#owner-editor');

    if (profile === 'tag-remove') {
      await page.locator('.ant-select-selection-item-remove').first().click();
    }
    else if (profile === 'token-split') {
      await editor.fill('Alpha;Beta');
    }
    else if (profile === 'tag-submit') {
      await editor.fill('free');
      await editor.press('Enter');
    }
    else {
      await editor.click();
      await page.getByRole('option', { name: 'Alpha', exact: true }).click();
    }

    await expect(page.locator('#owner-events')).toHaveText(JSON.stringify(events));
    if (profile === 'unmount') {
      await expect(editor).toHaveCount(0);
      await expect(page.locator('.ant-select-dropdown')).toHaveCount(0);
    }
  });
}

for (const { profile, focused, events } of closeObservation.react) {
  for (const bound of [false, true]) {
    const name = bound ? `${profile}, bound open` : profile;
    test(`Select closes once when a default-open option choice removes the field (${name})`, async ({
      page
    }) => {
      const query = new URLSearchParams({ scenario: 'close' });
      if (bound) query.set('bound', '');
      await page.goto('/select-selection-owner.html?' + query);
      const editor = page.locator('#open-owner-editor');
      const ownerOpen = page.locator('#open-owner-state');
      await expect(editor).toHaveAttribute('aria-expanded', 'true');
      if (bound) await expect(ownerOpen).toHaveText('true');
      if (focused) {
        await editor.focus();
        await expect(editor).toBeFocused();
      }
      else {
        await expect(editor).not.toBeFocused();
      }

      await page.getByRole('option', { name: 'Alpha', exact: true }).click();

      await expect(editor).toHaveCount(0);
      await expect(page.locator('.ant-select-dropdown')).toHaveCount(0);
      if (bound) await expect(ownerOpen).toHaveText('false');
      await page.evaluate(() => new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))));

      // Svelte's blur comes from the connected input as the branch is removed.
      const expected = focused
        ? [['change', 'a'], ['open', false], ['blur'], ['select', 'a']]
        : events;
      await expect(page.locator('#open-owner-events')).toHaveText(JSON.stringify(expected));
    });
  }
}
