import type { ElementHandle, Locator } from '@playwright/test';
import observation from '../../reference/ant-design-choice-container-update-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: observation.reference.viewport, reducedMotion: 'reduce' });

type ChoiceFrame = (typeof observation.cases)[number]['initial'];

/** Checks that the public option label appears at the recorded container. */
async function expectFrame(panel: Locator, original: ElementHandle, frame: ChoiceFrame) {
  const { label, ...placement } = frame;
  await expect(panel.getByText(label, { exact: true })).toBeVisible();
  await expect.poll(() => panel.evaluate((node, previous) => ({
    target: node.closest('[data-choice-site]')?.id, samePanel: node === previous
  }), original)).toEqual(placement);
}

for (const sample of observation.cases) {
  test(`${sample.family} refreshes its ${sample.mode} container on an options update`, async ({ page }) => {
    const query = new URLSearchParams({
      fixture: 'choice-container-update', family: sample.family, mode: sample.mode
    });
    await page.goto('/?' + query);

    const editor = page.getByRole('combobox');
    const panel = page.locator('.choice-container-update-panel');
    await expect(panel).toBeVisible();
    const original = await panel.elementHandle();
    try {
      await editor.focus();
      await expectFrame(panel, original, sample.initial);

      await page.locator('#same-choice').evaluate((button: HTMLButtonElement) => button.click());
      await expectFrame(panel, original, sample.sameTarget);

      await page.evaluate(() => {
        document.getElementById('choice-site-one')?.removeAttribute('data-choice-target');
        document.getElementById('choice-site-two')?.setAttribute('data-choice-target', '');
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await expectFrame(panel, original, sample.beforeUpdate);

      await page.locator('#move-choice').evaluate((button: HTMLButtonElement) => button.click());
      // The native portal keeps the current list and the focused editor.
      await expectFrame(panel, original, { ...sample.moved, samePanel: true });
      await expect(editor).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(editor).toBeFocused();
    }
    finally {
      await original.dispose();
    }
  });
}
