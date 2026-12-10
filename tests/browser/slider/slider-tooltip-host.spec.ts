import observation from '../../reference/ant-design-slider-tooltip-host-observation.json'
  with { type: 'json' };
import {
  armSliderTooltipHost, disposeSliderTooltipElements, prepareSliderTooltipHost,
  readSliderTooltipHost, sliderTooltipHostProfiles, useSliderTooltipHost
} from './slider-tooltip-host-driver';
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const { id, stationary, retargeted } of observation.cases) {
  const profile = sliderTooltipHostProfiles.find(sample => sample.id === id);
  if (!profile) throw new Error(`Unknown Slider tooltip host profile ${id}`);

  for (const move of [false, true]) {
    const source = move ? retargeted : stationary;
    const target = move ? 'with a pending host change' : 'at the same host';
    test(`${id} resolves the Slider tooltip ${target}`, async ({ page }) => {
      const query = new URLSearchParams({ fixture: 'slider-tooltip-host', sample: id });
      await page.goto('/?' + query);

      const elements = await prepareSliderTooltipHost(page, profile);
      try {
        await expect.poll(() => readSliderTooltipHost(page, elements)).toEqual(source.before);
        if (move) {
          await armSliderTooltipHost(page, profile);
          await expect.poll(() => readSliderTooltipHost(page, elements)).toEqual(source.before);
        }

        await useSliderTooltipHost(page, profile);

        // The native scalar reports completion only after an accepted keyboard change.
        const unchangedScalar = !profile.mode && !profile.action
          && source.before.values[0] === source.after.values[0];
        const events = unchangedScalar
          ? source.after.events.filter(([name]) => name !== 'complete') : source.after.events;
        // The native portal moves the same node and retains its edited content.
        const panels = source.after.panels.map((panel, index) => ({
          ...panel, same: true, draft: source.before.panels[index].draft
        }));
        await expect.poll(() => readSliderTooltipHost(page, elements)).toEqual({
          ...source.after, panels, events
        });
        await expect.poll(() => page.getByRole('slider').evaluateAll(thumbs => {
          const ids = new Set(thumbs.flatMap(thumb =>
            thumb.getAttribute('aria-describedby')?.split(/\s+/) ?? []));
          const visible = document.querySelectorAll('.ant-slider-tooltip:popover-open');
          return [...visible].filter(panel => ids.has(panel.id)).length;
        })).toBe(panels.length);
      }
      finally {
        await disposeSliderTooltipElements(elements);
      }
    });
  }
}
