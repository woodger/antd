import observation from '../reference/ant-design-choice-keyboard-owner-observation.json'
  with { type: 'json' };
import { expect, test } from './test';
import {
  choiceKeyboardProfiles, observeChoiceKeyboardOwner, type ChoiceKeyboardEditor, type ChoiceKeyboardProfile
} from './choice-keyboard-owner-driver';

const { viewport, locale, timezoneId } = observation.reference;
test.use({ viewport, locale, timezoneId });

type Samples = typeof observation.samples;
type Frame = Samples[keyof Samples][number];
const samples: Record<string, Frame[]> = observation.samples;
const editors: readonly ChoiceKeyboardEditor[] = ['default', 'replacement'];

/** Changes the recorded prevention flag for a known native editor action. */
function setKeyDefault(events: Frame['events'][number][], index: number, prevented: boolean) {
  const [name, revision, key] = events[index];
  if ((name !== 'input' && name !== 'down') || typeof revision !== 'number' || typeof key !== 'string') {
    throw new Error('Expected a recorded keydown');
  }
  events[index] = [name, revision, key, prevented];
}

/** Applies the native blur and keyboard defaults around the same keyboard action. */
function expectedFrames(frames: Frame[], profile: ChoiceKeyboardProfile, editor: ChoiceKeyboardEditor) {
  return frames.map((frame, index) => {
    const select = profile.family === 'select';
    const defaultSelect = select && editor === 'default';
    const cascader = profile.family === 'cascader';
    const defaultCascader = cascader && editor === 'default';
    const events = [...frame.events];
    const editing = events.findIndex(([name]) => name === 'input');

    if (editing >= 0 && frame.expanded === null) {
      // A connected Svelte editor emits native blur during removal, including a close for standard Select.
      const blur = ['blur', 0];
      if (defaultSelect && profile.settings.open) events.splice(editing + 1, 0, ['open', 0, false], blur);
      else events.splice(editing + 1, 0, blur);
    }

    const root = events.findIndex(([name]) => name === 'down');
    if (defaultCascader && frames[index - 1]?.expanded === 'true' && events[editing]?.[2] === 'ArrowDown') {
      // The standard Cascader lets the input hook cancel the arrow before native navigation.
      setKeyDefault(events, editing, false);
      if (root >= 0 && (frame.expanded === null || profile.settings.update === 'disable')) {
        setKeyDefault(events, root, false);
      }
    }

    if (editing >= 0 && profile.settings.update === 'disable') {
      // Disabling the selector blocks additional open requests and active-row changes.
      return { ...frame, events: events.filter(([name]) => name !== 'open' && name !== 'active') };
    }

    const preventBackspace = frame.step === 'Backspace down' && (defaultSelect || profile.family === 'tree-select');
    const preventClosedArrow = (select || defaultCascader)
      && profile.scenario === 'close' && frame.step === 'ArrowDown down';
    if (root >= 0 && (preventBackspace || preventClosedArrow)) {
      setKeyDefault(events, root, true);
    }

    if ((defaultSelect || cascader) && frame.step === 'Enter down') {
      // Native editor selection requests its close before the selector listener.
      const close = events.findIndex(([name, , open]) => name === 'open' && open === false);
      if (root >= 0 && close > root) {
        const [notification] = events.splice(close, 1);
        events.splice(root, 0, notification);
      }
    }
    return { ...frame, events };
  });
}

for (const profile of choiceKeyboardProfiles) {
  for (const editor of editors) {
    test(`${profile.id} keeps the current key action with a ${editor} editor`, async ({ page }) => {
      const params = new URLSearchParams({ profile: profile.id, editor });
      await page.goto(`/choice-keyboard-owner.html?${params}`);

      const frames = await observeChoiceKeyboardOwner(page, profile);

      const source = samples[profile.id];
      if (!source) throw new Error(`Missing the React recording for ${profile.id}`);
      expect(frames).toEqual(expectedFrames(source, profile, editor));
      if (profile.settings.update === 'remove') {
        await expect(page.locator('#choice-keyboard-editor, .ant-select-dropdown')).toHaveCount(0);
      }
    });
  }
}
