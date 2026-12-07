import observation from '../../reference/ant-design-auto-complete-keyboard-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  autoCompleteKeyboardProfiles, observeAutoCompleteKeyboard, settleBackfillFrames, type AutoCompleteKeyboardEditor
} from './auto-complete-keyboard-driver';

const { viewport, locale, timezoneId } = observation.reference;
test.use({ viewport, locale, timezoneId });

type Samples = typeof observation.samples;
type Frame = Samples[keyof Samples][number];
const samples: Record<string, Frame[]> = observation.samples;
const editors: AutoCompleteKeyboardEditor[] = ['default', 'component', 'snippet'];

// The pinned build can display a stale preview over a removed option, a disabled option, or a new value.
const nativePreviewValues: Record<string, Record<string, string>> = {
  'backfill-removed-option': { 'owner opens': 'draft' },
  'backfill-disabled-option': { 'owner disables beta': 'draft', 'owner opens': 'draft' },
  'backfill-controlled-value': { 'owner replaces value': 'remote', 'click editor': 'remote' }
};

/** Accounts for the standard editor's single open request and native blur during removal. */
function expectedFrames(frames: Frame[], editor: AutoCompleteKeyboardEditor, profile: string, removed: boolean) {
  return frames.map(frame => {
    const value = nativePreviewValues[profile]?.[frame.step] ?? frame.value;
    if (frame.step === 'focus outside' && editor !== 'component') {
      // The direct native editor closes during blur, before the public onBlur callback.
      return { ...frame, value, events: [...frame.events].reverse() };
    }
    if (frame.step !== 'Enter down') {
      return { ...frame, value };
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

    return { ...frame, value, events };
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
      const expected = expectedFrames(source, editor, profile.id, profile.ownerAction === 'remove');
      if (profile.recordKeyEvents === false) {
        expect(settleBackfillFrames(frames)).toEqual(settleBackfillFrames(expected));
      }
      else {
        expect(frames).toEqual(expected);
      }
      if (profile.ownerAction === 'remove') {
        await expect(page.locator('.ant-select-dropdown')).toHaveCount(0);
      }
    });
  }
}
