import reference from '../../reference/ant-design-float-back-top-target-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeBackTopTarget } from './float-back-top-target-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

test('BackTop resolves the subscribed scroll target, click, and resize like React', async ({ page }) => {
  await page.goto('/select-components-hydration.html');
  await page.addScriptTag({ type: 'module', url: '/float-back-top-target.client.ts' });

  expect(await observeBackTopTarget(page)).toEqual(reference.result);
});
