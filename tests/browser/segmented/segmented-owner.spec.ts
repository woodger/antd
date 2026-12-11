import { expect, test } from '../test';
import source from '../../reference/ant-design-segmented-owner-reference.json' with { type: 'json' };
import reselect from '../../reference/ant-design-segmented-reselect-reference.json'
  with { type: 'json' };
import {
  activateSegmentedOwner, readSegmentedOwner, type SegmentedOwnerScenario
} from './segmented-owner-driver';

type Frame = (typeof source.profiles)[number]['frames'][number];

// Svelte preserves single arrow requests, focus recovery, checked state after reset,
// and function-binding rejection with an undefined value.
const svelteFrames = new Map<string, Partial<Frame>>([
  ['prop-rejects-arrows/ArrowRight Weekly', { events: [['change', 0, 'month']] }],
  ['prop-rejects-arrows/ArrowRight Monthly', { focus: 'Monthly', events: [['change', 0, 'month']] }],
  ['prop-rejects-arrows/ArrowLeft Monthly', { focus: 'Zero' }],
  ['prop-rejects-arrows/ArrowUp Zero', { focus: 'Zero', events: [['change', 0, 0]] }],
  ['binding-normalizes/ArrowLeft Monthly', { events: [['change', 1, 'week']] }],
  ['release-default/Reset', { checked: ['Weekly'] }],
  ['local-options/Remove month', { focus: 'Final' }],
  ['local-options/Restore month', { focus: 'Final' }],
  ['local-options/Reset', { checked: ['Monthly'], focus: 'Final' }],
  ['empty-initial-options/Reset', { checked: ['Weekly'], form: ['on'] }],
  ['release-refused-by-binding/Weekly', { checked: [], selected: [], form: [] }],
  ['release-refused-by-binding/ArrowRight Weekly', {
    checked: [], selected: [], focus: 'Zero', form: [], events: [['change', 0, 0]]
  }],
  ['release-refused-by-binding/Reset', { checked: [], selected: [], focus: 'Zero', form: [] }]
]);

test.use({ viewport: source.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

const profiles = [...source.profiles, ...reselect.profiles];
for (const { scenario: input, initial, frames, errors } of profiles) {
  const scenario: SegmentedOwnerScenario = input;
  test('Segmented preserves native selection and its callbacks during ' + scenario.id, async ({ page }) => {
    expect(errors).toEqual([]);
    await page.goto('/?fixture=segmented-owner&profile=' + scenario.id);
    await expect(page.locator('#segmented-owner-form')).toBeVisible();
    await expect.poll(() => readSegmentedOwner(page)).toEqual(initial);

    const events: Frame['events'][number][] = [...initial.events];
    let ownerValue = scenario.initial;
    const bindingEvents: unknown[][] = [];

    for (const frame of frames) {
      const { action, events: next, ...state } = {
        ...frame,
        ...svelteFrames.get(scenario.id + '/' + frame.action)
      };
      await test.step(action, async () => {
        await activateSegmentedOwner(page, action);
        events.push(...next);

        await expect.poll(() => readSegmentedOwner(page)).toEqual({ ...state, events });
        if (scenario.owner === 'binding') {
          if (action === 'Release') ownerValue = undefined;
          for (const [, , requested] of next) {
            if (!scenario.reject) ownerValue = scenario.substitute ?? requested;
            bindingEvents.push(['write', requested], ['read', ownerValue]);
          }
          await expect(page.locator('#segmented-owner-binding')).toHaveText(JSON.stringify(bindingEvents));
        }
      });
    }
  });
}
