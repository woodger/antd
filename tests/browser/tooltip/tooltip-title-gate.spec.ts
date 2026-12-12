import { expect, test } from '../test';
import reference from '../fixtures/ant-design-tooltip-title-gate-reference.json' with { type: 'json' };
import { observeTooltipTitleGate, tooltipTitleGateProfiles } from './tooltip-title-gate-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const profile of tooltipTitleGateProfiles) {
  test(`Tooltip handles a title becoming available after ${profile}`, async ({ page }) => {
    await page.goto('/?fixture=tooltip-content');
    await page.getByLabel('Tooltip content mode', { exact: true }).selectOption('title-gate');
    await page.getByLabel('Tooltip title gate', { exact: true }).selectOption(profile);

    expect(await observeTooltipTitleGate(page, profile)).toEqual(reference.cases[profile]);
  });
}
