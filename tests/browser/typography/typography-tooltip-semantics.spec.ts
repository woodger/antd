import reference from '../../reference/ant-design-typography-tooltip-semantics.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeTypographyTooltipSemantics } from './typography-tooltip-semantics-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

test('Typography tooltip semantics receive authored values before and after opening', async ({ page }) => {
  await page.goto('/select-components-hydration.html');
  await page.addScriptTag({ type: 'module', url: '/typography-tooltip-semantics.client.ts' });
  const actual = await observeTypographyTooltipSemantics(page);

  expect(actual).toEqual(reference.browser);
});
