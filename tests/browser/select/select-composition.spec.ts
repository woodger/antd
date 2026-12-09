import { expect, test } from '../test';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-select-composition-reference.json'
  with { type: 'json' };
import {
  actOnComposition, compositionEditor, compositionProfiles, readComposition
} from './select-composition-driver';

test.use({ locale: reference.reference.locale });

for (const profile of compositionProfiles) {
  const entry = Object.entries(reference.cases).find(([id]) => id === profile.id);
  if (!entry) throw new Error(`Missing reference for ${profile.id}`);

  const [, frames] = entry;
  const component = profile.tree ? 'TreeSelect' : 'Select';
  test(`${component} matches React query processing during ${profile.id} composition`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/?fixture=select-composition&profile=${profile.id}`);
    await compositionEditor(page).focus();
    expect(frames).toHaveLength(profile.actions.length);

    for (const [index, action] of profile.actions.entries()) {
      await test.step(action, async () => {
        await actOnComposition(page, action);
        const { action: recordedAction, ...frame } = frames[index];
        expect(recordedAction).toBe(action);
        // The native, closed single input displays the selected option itself.
        const expected = profile.selected && !frame.open ? { ...frame, query: 'Existing choice' } : frame;
        await expect.poll(() => readComposition(page, profile.tree)).toEqual(expected);
      });
    }
    await expect(compositionEditor(page)).toBeFocused();
  });
}

test('Select respects a native compositionend handler that cancels the pending query', async ({ page }) => {
  await page.goto('/?fixture=select-composition&profile=single&prevent');
  await compositionEditor(page).focus();
  await actOnComposition(page, 'start');
  await actOnComposition(page, 'commit');

  await expect(compositionEditor(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#select-composition-events')).toHaveText('[]');
});

test('Select drops the pending IME query when the native handler removes its editor', async ({ page }) => {
  await page.goto('/?fixture=select-composition&profile=single&remove');
  await compositionEditor(page).focus();
  await actOnComposition(page, 'start');
  await actOnComposition(page, 'commit');

  await expect(compositionEditor(page)).toHaveCount(0);
  await expect(page.locator('#select-composition-events')).toHaveText('[]');
});
