import type { ElementHandle, Page } from '@playwright/test';
import observation from '../../reference/ant-design-color-picker-container-update-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: observation.reference.viewport, reducedMotion: 'reduce' });

interface PaletteNodes {
  panel: ElementHandle;
  draft: ElementHandle;
}

/** Compares the live portal and its draft to the nodes before the update. */
async function snapshot(page: Page, original: PaletteNodes | null) {
  return page.evaluate(previous => {
    const popup = document.querySelector('.ant-color-picker.ant-popover');
    const draft = popup?.querySelector<HTMLInputElement>('[aria-label="Palette draft"]');

    return {
      target: popup?.closest('[data-palette-host]')?.id,
      samePanel: popup === previous?.panel,
      draft: {
        same: draft === previous?.draft,
        value: draft?.value,
        selection: [draft?.selectionStart, draft?.selectionEnd],
        focused: Boolean(draft && draft === draft.ownerDocument.activeElement)
      },
      color: document.querySelector('.ant-color-picker-trigger-text')?.textContent
    };
  }, original);
}

for (const sample of observation.cases) {
  const name = `ColorPicker resolves its ${sample.mode} container for ${sample.profile}`;
  test(name, async ({ page }) => {
    const query = new URLSearchParams({
      fixture: 'palette-container-update', mode: sample.mode, profile: sample.profile
    });
    await page.goto('/?' + query);

    const trigger = page.getByRole('button', { name: 'Color picker', exact: true });
    const root = await trigger.elementHandle();
    const panel = page.locator('.ant-color-picker.ant-popover').filter({ visible: true });
    const draft = panel.getByRole('textbox', { name: 'Palette draft' });
    let original: PaletteNodes | null = null;
    try {
      if (sample.initial) {
        await expect(panel).toBeVisible();
        await draft.fill('Edited palette');
        await draft.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 5));
        original = { panel: await panel.elementHandle(), draft: await draft.elementHandle() };
        await expect.poll(() => snapshot(page, original)).toEqual(sample.initial);

        if (sample.profile === 'closed') {
          await page.locator('#palette-close').evaluate((node: HTMLButtonElement) => node.click());
          await expect(panel).toHaveCount(0);
        }
        if (['existing', 'preset', 'closed'].includes(sample.profile)) {
          await page.evaluate(async () => {
            document.getElementById('palette-host-one')?.removeAttribute('data-palette-target');
            document.getElementById('palette-host-two')?.setAttribute('data-palette-target', '');
            for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
          });
        }
        await expect.poll(() => snapshot(page, original)).toEqual(sample.beforeUpdate);
      }
      else {
        await expect(panel).toHaveCount(0);
        await expect(page.locator('#palette-lookup')).toHaveText('false');
      }

      const action = sample.profile === 'preset'
        ? panel.locator('.ant-color-picker-presets-color') : page.locator('#palette-update');
      await action.evaluate((node: HTMLElement) => node.click());
      if (sample.closedPayload !== undefined) {
        const closedDraft = page.locator('[aria-label="Palette draft"]');
        await expect(closedDraft).toHaveCount(sample.closedPayload);
        await page.locator('#palette-reopen').evaluate((node: HTMLButtonElement) => node.click());
      }

      await expect(panel).toBeVisible();
      await expect.poll(() => snapshot(page, original)).toEqual(sample.updated);
      await expect(page.locator('#palette-update-events')).toHaveText(JSON.stringify(sample.events));
      if (sample.profile === 'replaced') await expect(page.locator('#palette-host-one')).toHaveCount(0);
      expect(await trigger.evaluate((node, previous) => node === previous, root)).toBe(true);

      await draft.focus();
      await draft.press('Escape');
      await expect(panel).toHaveCount(0);
      await expect(trigger).toBeFocused();
    }
    finally {
      await root.dispose();
      await original?.panel.dispose();
      await original?.draft.dispose();
    }
  });
}
