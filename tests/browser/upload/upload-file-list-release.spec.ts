import { expect, test } from '../test';
import reference from '../../reference/ant-design-upload-file-list-release-reference.json'
  with { type: 'json' };
import { actOnUploadRelease, readUploadRelease } from './upload-file-list-release-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId, reducedMotion: 'reduce' });

for (const { scenario, frames } of reference.profiles) {
  test('Upload matches React after releasing fileList for ' + scenario.id, async ({ page }) => {
    await page.goto('/?fixture=upload-file-list-release&profile=' + scenario.id);
    const editor = page.getByRole('textbox', { name: 'Upload editor' });
    await editor.focus();
    const input = page.locator('#upload-release-host input[type=file]');
    const initial = await input.elementHandle();

    for (const { action, ...state } of frames) {
      await test.step(action, async () => {
        await actOnUploadRelease(page, action);
        await expect.poll(() => readUploadRelease(page)).toEqual(state);
        await expect(page.locator('#upload-release-refs')).toHaveText('true');
      });
    }

    expect(await input.evaluate((node, original) => node === original, initial)).toBe(true);
  });
}
