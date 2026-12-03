import registry from '../../porting-registry';
import observation from '../../reference/ant-design-choice-escape-events-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { escapeKeyFields, observeEscapeKeys } from './select-platform-keys-driver';

const { viewport, locale, timeZone: timezoneId } = observation.reference;
test.use({ viewport, locale, timezoneId });

for (const field of escapeKeyFields) {
  test(`keeps Escape in the correct event phase for ${field}`, async ({ page }) => {
    const { version, revision } = registry.upstream;
    expect(observation.reference).toMatchObject({ version, revision });
    await page.goto(`/?fixture=select-platform-keys&field=${field}`);

    const frames = await observeEscapeKeys(page, field);

    // These native editor paths also suppress the browser's Escape default inside a dialog.
    const suppressesDefault = field === 'select' || field === 'select-custom' || field === 'complete';
    const expected = observation.samples[field].map(frame => ({
      ...frame,
      events: frame.events.map(entry => suppressesDefault && frame.step === 'dismiss' && entry[0] === 'down'
        ? ['down', 'Escape', true, 'root'] : entry)
    }));
    expect(frames).toEqual(expected);
  });
}
