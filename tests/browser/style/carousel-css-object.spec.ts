import source from '../fixtures/ant-design-carousel-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

test('Carousel matches CSS object placement and preserves the active slide during updates', async ({
  page
}) => {
  await page.goto('/select-components-hydration.html?fixture=carousel-styles');
  await page.addScriptTag({ type: 'module', url: '/carousel-css-object.client.ts' });
  const regular = page.locator('#probe-regular');
  const viewport = source.reference.viewport;
  await page.setViewportSize({ ...viewport, width: source.settings.responsive[0].breakpoint + 200 });
  await expect(regular.locator('.slick-slider')).toBeVisible();
  await page.setViewportSize(viewport);
  await expect(regular.locator('.regular.slider')).toBeVisible();
  const next = page.locator('#probe-normal .slick-next');
  await next.click();
  await expect(page.locator('#probe-events')).toContainText('after:1');
  const readStyles = await observeStyles(page, source.settings.parts);

  for (const [phase, frame] of source.frames.entries()) {
    await setStylePhase(page, phase);

    const state = await page.evaluate(() => ({
      active: document.querySelector('#probe-normal .slick-current')?.textContent?.trim(),
      focused: document.querySelector('#probe-normal .slick-next') === document.activeElement,
      events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null')
    }));
    expect(state, 'Carousel state at phase ' + phase).toEqual(frame.state);
    expect(await readStyles(), 'Carousel CSS at phase ' + phase).toEqual(frame.slots);
  }
});
