import type { ElementHandle, Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-rate-character-reference.json' with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Compares both visual layers and the original rating control after character changes. */
function readFrame(group: Locator, original: ElementHandle[]) {
  return group.evaluate((node, original) => ({
    focused: node === document.activeElement,
    marks: [...node.querySelectorAll('.ant-rate-star')].map((star, index) => ({
      same: star === original[index],
      selected: star.querySelector('[role="radio"]')?.getAttribute('aria-checked'),
      state: ['full', 'half', 'zero']
        .find(name => star.classList.contains('ant-rate-star-' + name)),
      layers: [...star.querySelectorAll('.ant-rate-star-first, .ant-rate-star-second')]
        .map(layer => ({
          text: layer.textContent,
          emphasis: layer.querySelector('[data-probe-symbol]')?.textContent ?? null,
          defaultStar: Boolean(layer.querySelector('.anticon-star'))
        }))
    })),
    events: JSON.parse(document.getElementById('probe-events')?.textContent ?? 'null')
  }), original);
}

for (const { profile, frames } of reference.cases) {
  test('Rate renders structured characters in both layers for ' + profile, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile);
    await page.addScriptTag({ type: 'module', url: '/rate-character.client.ts' });
    const group = page.getByRole('radiogroup', { name: 'Probe rating', exact: true });
    const radio = group.getByRole('radio', { name: '2', exact: true });
    await group.focus();
    const original = await group.locator('.ant-rate-star').elementHandles();

    for (const [phase, frame] of frames.entries()) {
      await setStylePhase(page, phase);
      if (phase === 1) await group.press(profile === 'rtl' ? 'ArrowLeft' : 'ArrowRight');

      await expect.poll(() => readFrame(group, original), { message: 'Character phase ' + phase })
        .toEqual(frame);
      await expect(radio).toHaveAttribute('tabindex', '0');
      const mode = reference.settings.phases[phase];
      if (mode === 'boolean' || mode === 'null') {
        await expect(radio).toBeHidden();
      }
      else {
        await expect(radio).toBeVisible();
      }
    }
  });
}
