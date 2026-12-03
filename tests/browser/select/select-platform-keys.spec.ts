import registry from '../../porting-registry';
import observation from '../../reference/ant-design-select-platform-keys-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  observePlatformKeys, platformKeyFields, platformKeyOptions, platformVersions, setPlatformVersion
} from './select-platform-keys-driver';

const { viewport, locale, timeZone: timezoneId } = observation.reference;
test.use({ viewport, locale, timezoneId });

for (const platform of ['mac', 'linux'] as const) {
  for (const field of platformKeyFields) {
    test(`matches platform navigation for ${platform} ${field}`, async ({ page }) => {
      const { version, revision } = registry.upstream;
      expect(observation.reference).toMatchObject({ version, revision });
      await page.addInitScript(setPlatformVersion, platformVersions[platform]);
      await page.goto(`/?fixture=select-platform-keys&field=${field}`);

      const frames = await observePlatformKeys(page);

      const expected = observation.samples[`${platform}-${field}`].map(frame => {
        // The standard Svelte Select mirrors its selected label into the closed editor.
        if (field !== 'select' || frame.step !== 'select') {
          return frame;
        }

        const selection = frame.events.find(event => event[0] === 'select');
        const option = platformKeyOptions.find(option => option.value === selection?.[1]);
        return { ...frame, text: option?.label ?? frame.text };
      });
      expect(frames).toEqual(expected);
    });
  }
}
