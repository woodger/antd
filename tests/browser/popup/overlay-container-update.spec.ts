import type { ElementHandle, Locator } from '@playwright/test';
import observation from '../../reference/ant-design-overlay-container-update-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: observation.reference.viewport, reducedMotion: 'reduce' });

type OverlayFrame = (typeof observation.cases)[number]['initial'];

/** Reads the destination and the state that belongs to the current panel node. */
function readPanel(panel: Locator, original: ElementHandle) {
  return panel.evaluate((node, previous) => {
    const draft = node.querySelector('input');
    return {
      target: node.closest('[data-popup-site]')?.id,
      samePanel: node === previous,
      draft: draft ? {
        value: draft.value,
        focused: draft === document.activeElement,
        selection: [draft.selectionStart, draft.selectionEnd]
      } : null
    };
  }, original);
}

/** Checks the updated content and placement together after the DOM commit. */
async function expectFrame(panel: Locator, original: ElementHandle, frame: OverlayFrame) {
  const { message, ...state } = frame;
  await expect(panel.getByText(message, { exact: true })).toBeVisible();
  await expect.poll(() => readPanel(panel, original)).toEqual(state);
}

for (const sample of observation.cases) {
  test(`${sample.family} revisits its ${sample.mode} container after content changes`, async ({ page }) => {
    const query = new URLSearchParams({
      fixture: 'overlay-container-update', family: sample.family, mode: sample.mode
    });
    await page.goto('/?' + query);

    const opener = page.locator('#popup-trigger');
    const panel = page.locator('.overlay-container-update-surface:popover-open');
    await opener.click();
    await expect(panel).toBeVisible();
    const original = await panel.elementHandle();
    try {
      if (sample.initial.draft) {
        const draft = panel.getByRole('textbox', { name: 'Popup draft', exact: true });
        await draft.fill(sample.initial.draft.value);
        await draft.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 7));
      }
      await expectFrame(panel, original, sample.initial);

      await page.locator('#same-popup').evaluate((button: HTMLButtonElement) => button.click());
      await expectFrame(panel, original, sample.sameTarget);

      await page.evaluate(() => {
        document.getElementById('overlay-site-one')?.removeAttribute('data-popup-target');
        document.getElementById('overlay-site-two')?.setAttribute('data-popup-target', '');
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await expectFrame(panel, original, sample.beforeUpdate);

      await page.locator('#move-popup').evaluate((button: HTMLButtonElement) => button.click());
      // Native popovers move the live node and retain the field state and focus.
      await expectFrame(panel, original, {
        ...sample.moved, samePanel: true, draft: sample.beforeUpdate.draft
      });

      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(opener).toBeFocused();
    }
    finally {
      await original.dispose();
    }
  });
}
