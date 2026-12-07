import type { Page } from '@playwright/test';

export const sliderBlurProfiles = [
  { id: 'single-neighbor', range: false, action: 'neighbor', delay: 0 },
  { id: 'single-programmatic', range: false, action: 'programmatic', delay: 0 },
  { id: 'range-programmatic-delay', range: true, action: 'programmatic', delay: 0.2 },
  { id: 'settings-updated-before-blur', range: false, action: 'retune', delay: 0 },
  { id: 'focused-removal', range: false, action: 'remove', delay: 0 }
] as const;

export type SliderBlurProfile = (typeof sliderBlurProfiles)[number];

/** Repeats the native focus action and reads requests on either side of the configured delay. */
export async function observeSliderBlurLifetime(page: Page, profile: SliderBlurProfile) {
  const fixture = page.locator('[data-slider-blur-fixture]');
  const thumb = page.getByRole('slider', { name: 'Blur handle', exact: true });
  const outside = page.getByRole('button', { name: 'Next focus target', exact: true });
  await fixture.evaluate(element => {
    const events: unknown[] = [];
    document.addEventListener('slider-blur-entry', event => {
      if (event instanceof CustomEvent) {
        events.push(event.detail);
        element.setAttribute('data-events', JSON.stringify(events));
      }
    });
  });
  await thumb.focus();
  const start = new Date('2026-01-01T00:00:00Z');
  const pause = new Date('2026-01-01T00:00:01Z');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(pause);

  if (profile.action === 'retune') {
    await page.getByRole('button', { name: 'Replace blur settings', exact: true })
      .dispatchEvent('click');
  }
  if (profile.action === 'neighbor') {
    await outside.focus();
  }
  else if (profile.action === 'remove') {
    await page.keyboard.press('ArrowRight');
  }
  else {
    await thumb.blur();
  }

  /** Reads the owner's event log and checks that the focus target has the expected lifetime. */
  const read = () => fixture.evaluate(element => ({
    events: JSON.parse(element.getAttribute('data-events') ?? '[]') as (string | boolean | number)[][],
    outsideFocused: document.activeElement?.id === 'slider-blur-outside',
    handles: element.querySelectorAll('[role="slider"], input[type="range"]').length
  }));
  if (profile.delay > 0) {
    await page.clock.runFor(profile.delay * 1000 - 1);
    const beforeDeadline = await read();
    await page.clock.runFor(1);
    const settled = await read();

    return { beforeDeadline, settled };
  }

  await page.clock.runFor(1);
  const settled = await read();

  return { settled };
}
