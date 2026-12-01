import type { ElementHandle, Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-progress-format-reference.json' with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Reads the inline indicator or the visible miniature circle tooltip. */
function readFrame(owner: Locator, original: ElementHandle) {
  return owner.evaluate((node, original) => {
    let indicator = node.querySelector('.ant-progress-indicator');
    let location: string | null = indicator ? 'inline' : null;
    if (!indicator) {
      indicator = document.querySelector('.ant-tooltip:popover-open .ant-progress-indicator');
      if (indicator) location = 'popup';
    }

    return {
      location,
      text: indicator?.textContent ?? null,
      authoredValue: indicator?.querySelector('[data-probe-number]')?.textContent ?? null,
      title: indicator?.getAttribute('title') ?? null,
      value: node.getAttribute('aria-valuenow'),
      same: node === original
    };
  }, original);
}

for (const { profile, frames } of reference.cases) {
  test('Progress shows structured formatter output for ' + profile, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile);
    await page.addScriptTag({ type: 'module', url: '/progress-format.client.ts' });
    const owner = page.getByRole('progressbar', { name: 'Transfer progress', exact: true });
    const original = await owner.elementHandle();
    if (profile === 'micro') await owner.locator('.ant-progress-body').hover();

    for (const [phase, frame] of frames.entries()) {
      await setStylePhase(page, phase);
      const mode = reference.settings.phases[phase];
      const accessibleValue = mode === 'zero' ? '0' : frame.value + '%';
      // Existing scalar results have a native title based on the accessible value.
      const expected = mode === 'zero' || mode === 'boolean'
        ? { ...frame, title: accessibleValue } : frame;
      await expect.poll(() => readFrame(owner, original), { message: 'Format phase ' + phase })
        .toEqual(expected);
      await expect(owner).toHaveAttribute('aria-valuetext', accessibleValue);
      if (profile === 'micro' && frame.authoredValue) {
        await expect(page.getByRole('tooltip', { name: frame.text ?? '', exact: true }))
          .toBeVisible();
      }
    }
  });
}
