import type { ElementHandle, Locator } from '@playwright/test';
import observation from '../../reference/ant-design-image-container-update-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: observation.reference.viewport, reducedMotion: 'reduce' });

/** Reads the panel and the currently displayed source after the portal settles. */
function readViewer(viewer: Locator, original: ElementHandle) {
  return viewer.evaluate((panel, previous) => ({
    target: panel.closest('[data-image-site]')?.id,
    image: panel.querySelector('img')?.src.split('#').at(-1),
    samePanel: panel === previous
  }), original);
}

for (const sample of observation.cases) {
  test(`${sample.kind} image preview revisits its ${sample.mode} container on image updates`, async ({ page }) => {
    const query = new URLSearchParams({
      fixture: 'image-container-update', kind: sample.kind, mode: sample.mode
    });
    await page.goto('/?' + query);

    const opener = page.locator('#open-viewer');
    const viewer = page.locator('dialog.image-container-update-viewer');
    const zoom = viewer.getByRole('button', { name: 'zoomIn', exact: true });
    await opener.click();
    await expect(viewer).toBeVisible();
    const original = await viewer.elementHandle();
    try {
      await expect.poll(() => readViewer(viewer, original)).toEqual(sample.initial);
      await zoom.focus();

      await page.locator('#same-image').evaluate((button: HTMLButtonElement) => button.click());
      await expect.poll(() => readViewer(viewer, original)).toEqual(sample.sameTarget);
      await expect(zoom).toBeFocused();

      await page.evaluate(() => {
        document.getElementById('image-site-one')?.removeAttribute('data-image-target');
        document.getElementById('image-site-two')?.setAttribute('data-image-target', '');
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await expect.poll(() => readViewer(viewer, original)).toEqual(sample.beforeUpdate);

      await page.locator('#move-image').evaluate((button: HTMLButtonElement) => button.click());
      await expect.poll(() => readViewer(viewer, original)).toEqual(sample.moved);
      await expect(viewer).toBeFocused();

      await page.keyboard.press('Escape');
      await expect(viewer).toBeHidden();
      await expect(opener).toBeFocused();
    }
    finally {
      await original.dispose();
    }
  });
}
