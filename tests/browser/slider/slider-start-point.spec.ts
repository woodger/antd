import type { Locator, Page } from '@playwright/test';
import reference from '../../reference/ant-design-slider-start-point-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

/** Compares track rectangles to the rail without relying on the selected CSS side. */
function readSlider(fixture: Locator, vertical: boolean) {
  return fixture.evaluate((root, vertical) => {
    const railElement = root.querySelector('.ant-slider-rail');
    if (!railElement) throw new Error('Missing Slider rail');

    const rail = railElement.getBoundingClientRect();
    const axis = vertical ? 'top' : 'left';
    const dimension = vertical ? 'height' : 'width';

    /** Measures the offset and length of each track in rail percentages. */
    function readTracks(selector: string) {
      return [...root.querySelectorAll(selector)].map(element => {
        const box = element.getBoundingClientRect();
        return [box[axis] - rail[axis], box[dimension]]
          .map(size => Math.round(size / rail[dimension] * 10000) / 100);
      });
    }

    return {
      segment: readTracks('.ant-slider-track'),
      aggregate: readTracks('.ant-slider-tracks'),
      values: [...root.querySelectorAll('input[type="range"]')]
        .map(element => Number(element.getAttribute('aria-valuenow'))),
      marks: [...root.querySelectorAll('.ant-slider-mark-text-active')]
        .map(element => element.textContent),
      activeDots: root.querySelectorAll('.ant-slider-dot-active').length,
      focused: root.contains(document.activeElement),
      events: JSON.parse(root.querySelector('[data-testid="track-origin-events"]')?.textContent
        ?? '[]')
    };
  }, vertical);
}

/** Updates the live profile while the current input retains focus. */
async function act(page: Page, input: Locator, step: string) {
  if (step === 'keydown') {
    await input.focus();
    await page.keyboard.down('ArrowRight');
  }
  else if (step === 'keyup') {
    await page.keyboard.up('ArrowRight');
  }
  else if (step === 'move-origin' || step === 'reset-origin') {
    await page.getByTestId(step).dispatchEvent('click');
  }
}

for (const { profile, frames } of reference.cases) {
  test(`Slider startPoint matches React for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256,
      repeat: 2
    });
    await page.goto(`/?fixture=slider-start-point&profile=${profile.id}`);
    const fixture = page.locator('#slider-start-point-fixture');
    const first = fixture.getByRole('slider').first();
    const original = await first.elementHandle();

    for (const { step, ...state } of frames) {
      await act(page, first, step);

      await expect.poll(() => readSlider(fixture, Boolean(profile.vertical)), { message: step })
        .toEqual(state);
      expect(await first.evaluate((element, mounted) => element === mounted, original)).toBe(true);
    }
  });
}
