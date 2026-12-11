import { expect, test } from '../test';
import reference from '../../reference/ant-design-input-value-release-reference.json'
  with { type: 'json' };
import { actOnInputRelease, readInputRelease, releaseEditor } from './input-value-release-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId, reducedMotion: 'reduce' });

for (const { scenario, frames } of reference.profiles) {
  test('Input matches React when the owner releases value for ' + scenario.id, async ({ page }) => {
    await page.goto('/?fixture=input-value-release&profile=' + scenario.id);
    const editor = releaseEditor(page);
    const initial = await editor.elementHandle();

    for (const { action, ...state } of frames) {
      await test.step(action, async () => {
        await actOnInputRelease(page, action);
        // A hidden password keeps its empty native reset value during a props update.
        const expected = scenario.field === 'password' && action === 'resize'
          ? { ...state, defaultValue: '' }
          : state;
        await expect.poll(() => readInputRelease(page)).toEqual(expected);
        expect(await editor.evaluate((node, before) => node === before, initial)).toBe(true);
      });
    }

    await initial?.dispose();
  });
}
