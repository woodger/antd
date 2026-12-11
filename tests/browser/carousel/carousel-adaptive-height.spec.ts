import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-carousel-adaptive-height-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';
import {
  carouselHeightModes, carouselHeightMotionModes, observeCarouselHeight,
  observeCarouselHeightMotion, type CarouselHeightProfile
} from './carousel-adaptive-height-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

test.beforeEach(() => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
  });
});

/** Loads the chosen profile against the built package. */
async function mount(page: Page, mode: CarouselHeightProfile) {
  await page.goto(`/select-components-hydration.html?profile=${mode}`);
  await page.addScriptTag({ type: 'module', url: '/carousel-adaptive-height.client.ts' });
}

for (const mode of carouselHeightModes) {
  test(`Carousel viewport follows content in ${mode} mode`, async ({ page }) => {
    await mount(page, mode);
    expect(await observeCarouselHeight(page)).toEqual(reference.cases[mode]);
  });
}

for (const mode of carouselHeightMotionModes) {
  test(`Carousel reports completion for ${mode}`, async ({ page }) => {
    const source = reference.motion[mode];
    const started = ['before', 0, 1];
    const finished = ['after', 1];
    // Slick cancels the completion when the adaptive viewport changes height during motion.
    expect(source.events).toEqual(mode === 'motion-equal' ? [started, finished] : [started]);

    await mount(page, mode);
    expect(await observeCarouselHeightMotion(page, mode)).toEqual({
      ...source, events: [started, finished]
    });
  });
}
