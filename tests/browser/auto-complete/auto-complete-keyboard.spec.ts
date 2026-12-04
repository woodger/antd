import observation from '../../reference/ant-design-auto-complete-keyboard-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  autoCompleteKeyboardProfiles, observeAutoCompleteKeyboard, type AutoCompleteKeyboardEditor
} from './auto-complete-keyboard-driver';

const { viewport, locale, timezoneId } = observation.reference;
test.use({ viewport, locale, timezoneId });

type Samples = typeof observation.samples;
type Frame = Samples[keyof Samples][number];
const samples: Record<string, Frame[]> = observation.samples;
const editors: AutoCompleteKeyboardEditor[] = ['default', 'component', 'snippet'];

/** Accounts for the standard editor's single open request and native blur during removal. */
function expectedFrames(frames: Frame[], editor: AutoCompleteKeyboardEditor, removed: boolean) {
  return frames.map(frame => {
    if (frame.step !== 'Enter down') {
      return frame;
    }

    const events = [...frame.events];
    if (removed) {
      const nativeBlur = editor === 'component' ? [['blur', 0]] : [['open', 0, false], ['blur', 0]];
      events.splice(1, 0, ...nativeBlur);
    }
    else if (editor !== 'component') {
      // The pinned input and root both ask to open on Enter. The standard Svelte editor asks once.
      const duplicate = events.findIndex(([name, , open], index) => name === 'open' && open === true
        && events[index - 1]?.[0] === 'open' && events[index - 1]?.[2] === true);
      if (duplicate >= 0) events.splice(duplicate, 1);
    }

    return { ...frame, events };
  });
}

for (const profile of autoCompleteKeyboardProfiles) {
  for (const editor of editors) {
    test(`matches AutoComplete ${profile.id} with the ${editor} editor`, async ({ page }) => {
      const params = new URLSearchParams({ profile: profile.id, editor });
      await page.goto(`/auto-complete-keyboard.html?${params}`);

      const frames = await observeAutoCompleteKeyboard(page, profile);

      const source = samples[profile.id];
      if (!source) throw new Error(`Missing the React recording for ${profile.id}`);
      expect(frames).toEqual(expectedFrames(source, editor, profile.ownerAction === 'remove'));
      if (profile.ownerAction === 'remove') {
        await expect(page.locator('.ant-select-dropdown')).toHaveCount(0);
      }
    });
  }
}
