import { expect, test } from '../test';
import reference from '../../reference/ant-design-picker-current-time-owner-reference.json'
  with { type: 'json' };
import { chooseOwnerCurrentTime } from './picker-preset-owner-driver';

const { viewport, locale, timeZone: timezoneId, time } = reference.reference;
test.use({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
const fixedTime = new Date(time);

for (const { profile, count, frames, errors } of reference.samples) {
  const name = profile.join(' / ');
  test(`Picker applies the current time during an owner update for ${name}`, async ({ page }) => {
    await page.clock.setFixedTime(fixedTime);
    const query = new URLSearchParams({
      fixture: 'picker-preset-owner', profile: profile.join(':'), action: 'current'
    });
    await page.goto('/?' + query);
    const editors = page.locator('#preset-owner-host input');
    await expect(editors.first()).toBeVisible();
    const original = await editors.elementHandles();

    try {
      const actual = await chooseOwnerCurrentTime(page, count);

      expect(errors).toEqual([]);
      expect(actual).toEqual(frames);
      if (frames.at(-1)?.mounted) {
        const retained = await editors.evaluateAll((nodes, previous) => {
          return nodes.length === previous.length
            && nodes.every((node, index) => node === previous[index]);
        }, original);
        expect(retained).toBe(true);
      }
    }
    finally {
      for (const node of original) await node.dispose();
    }
  });
}
