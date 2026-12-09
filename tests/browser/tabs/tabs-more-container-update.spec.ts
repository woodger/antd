import type { ElementHandle, Page } from '@playwright/test';
import observation from '../../reference/ant-design-tabs-more-container-update-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

interface MoreNodes {
  panel: ElementHandle;
  draft: ElementHandle;
  mask: ElementHandle | null;
}

/** Reads the authored payload and mask even while the prepared menu is hidden. */
async function snapshot(page: Page, original: MoreNodes | null) {
  return page.evaluate(previous => {
    const panel = document.querySelector('.ant-tabs-dropdown');
    const draft = panel?.querySelector<HTMLInputElement>('[aria-label="More draft"]');
    const mask = document.querySelector('.ant-tabs-dropdown-mask');
    // Svelte can keep an empty native shell for hydration before the first open.
    const popup = draft ? panel : null;

    return {
      target: popup?.closest('[data-more-host]')?.id ?? null,
      samePanel: Boolean(popup && popup === previous?.panel),
      mask: mask?.closest('[data-more-host]')?.id ?? null,
      sameMask: Boolean(mask && mask === previous?.mask),
      hiddenLabel: popup?.textContent?.match(/(?:Initial|Updated) hidden tab/)?.[0] ?? null,
      draft: draft ? {
        same: draft === previous?.draft,
        value: draft.value,
        selection: [draft.selectionStart, draft.selectionEnd],
        focused: draft === draft.ownerDocument.activeElement
      } : null
    };
  }, original);
}

for (const sample of observation.cases) {
  const name = `Tabs More resolves its ${sample.mode} container for ${sample.profile}`;
  test(name, async ({ page }) => {
    const query = new URLSearchParams({
      fixture: 'tabs-more-container-update', mode: sample.mode, profile: sample.profile
    });
    await page.goto('/?' + query);

    const trigger = page.getByRole('button', { name: 'More tabs', exact: true });
    const triggerNode = await trigger.elementHandle();
    const panel = page.locator('.ant-tabs-dropdown').filter({ visible: true });
    const draft = panel.getByRole('textbox', { name: 'More draft' });
    const mask = page.locator('.ant-tabs-dropdown-mask');
    let original: MoreNodes | null = null;

    try {
      if (sample.initial) {
        if (sample.profile !== 'closed' && sample.profile !== 'force') await trigger.click();
        await expect(panel.getByText('Initial hidden tab', { exact: true })).toBeVisible();
        await draft.fill('Edited more draft');
        await draft.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 6));
        original = {
          panel: await panel.elementHandle(),
          draft: await draft.elementHandle(),
          mask: sample.initial.mask === null ? null : await mask.elementHandle()
        };
        await expect.poll(() => snapshot(page, original)).toEqual(sample.initial);

        if (sample.closedPayload !== undefined) {
          await page.locator('#more-close').evaluate((node: HTMLButtonElement) => node.click());
          await expect(panel).toHaveCount(0);
        }
        if (['existing', 'closed', 'force'].includes(sample.profile)) {
          await page.evaluate(async () => {
            document.getElementById('more-host-one')?.removeAttribute('data-more-target');
            document.getElementById('more-host-two')?.setAttribute('data-more-target', '');
            for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
          });
        }
        await expect.poll(() => snapshot(page, original)).toEqual(sample.beforeUpdate);
      }
      else {
        await expect(panel).toHaveCount(0);
        await expect(page.locator('#more-lookup')).toHaveText('false');
      }

      await page.locator('#more-update').evaluate((node: HTMLButtonElement) => node.click());
      if (sample.closedPayload !== undefined) {
        await expect.poll(() => snapshot(page, original)).toEqual(sample.closedPayload);
        await page.locator('#more-reopen').evaluate((node: HTMLButtonElement) => node.click());
      }

      await expect(panel).toHaveCount(1);
      await expect(panel.getByText('Updated hidden tab', { exact: true })).toBeVisible();
      await expect.poll(() => snapshot(page, original)).toEqual(sample.updated);
      await expect(mask).toHaveCount(sample.updated.mask === null ? 0 : 1);
      if (original && !sample.updated.samePanel) {
        expect(await original.panel.evaluate(node => node.isConnected)).toBe(false);
      }
      if (sample.profile === 'replaced') await expect(page.locator('#more-host-one')).toHaveCount(0);
      expect(await trigger.evaluate((node, previous) => node === previous, triggerNode)).toBe(true);

      await trigger.press('ArrowDown');
      await trigger.press('ArrowDown');
      await trigger.press('Enter');
      await expect(page.locator('#more-selected')).toHaveText(sample.selection.key);
      await expect(panel).toHaveCount(sample.selection.open ? 1 : 0);
      if (sample.selection.triggerFocused) await expect(trigger).toBeFocused();
      else await expect(trigger).not.toBeFocused();
    }
    finally {
      await triggerNode.dispose();
      await original?.panel.dispose();
      await original?.draft.dispose();
      await original?.mask?.dispose();
    }
  });
}
