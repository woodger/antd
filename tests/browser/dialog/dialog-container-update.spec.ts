import { strict as assert } from 'node:assert';
import type { ElementHandle, Locator } from '@playwright/test';
import observation from '../../reference/ant-design-dialog-container-update-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: observation.reference.viewport, reducedMotion: 'reduce' });

/** Reads the container and the original editable node through the rendered DOM. */
function readDraft(draft: Locator, original: ElementHandle) {
  return draft.evaluate((input: HTMLInputElement, previous) => ({
    target: input.closest('[data-dialog-site]')?.id,
    value: input.value,
    sameDraft: input === previous,
    focused: input === document.activeElement,
    selection: [input.selectionStart, input.selectionEnd]
  }), original);
}

for (const sample of observation.cases) {
  test(`${sample.kind} revisits its ${sample.mode} container when the owner changes the title`, async ({ page }) => {
    const query = new URLSearchParams({
      fixture: 'dialog-container-update', kind: sample.kind, mode: sample.mode
    });
    await page.goto('/?' + query);

    const opener = page.locator('#open-panel');
    const draft = page.getByRole('textbox', { name: 'Panel draft', exact: true });
    await opener.click();
    await draft.fill('Draft before move');
    await draft.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 7));
    const original = await draft.elementHandle();
    assert.ok(original);
    try {
      await expect.poll(() => readDraft(draft, original)).toEqual(sample.initial);

      await page.locator('#same-title').evaluate((button: HTMLButtonElement) => button.click());
      await expect(page.getByRole('dialog', { name: 'Updated panel', exact: true })).toBeVisible();
      await expect.poll(() => readDraft(draft, original)).toEqual(sample.sameTarget);

      await page.evaluate(() => {
        document.getElementById('site-one')?.removeAttribute('data-dialog-target');
        document.getElementById('site-two')?.setAttribute('data-dialog-target', '');
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await expect.poll(() => readDraft(draft, original)).toEqual(sample.beforeUpdate);

      await page.locator('#move-title').evaluate((button: HTMLButtonElement) => button.click());
      const moved = page.getByRole('dialog', { name: 'Moved panel', exact: true });
      await expect(moved).toBeVisible();
      await expect.poll(() => readDraft(draft, original)).toMatchObject({
        target: sample.moved.target,
        value: sample.moved.value,
        sameDraft: sample.moved.sameDraft
      });
      // The recreated native dialog owns focus until it restores the original opener on close.
      await expect.poll(() => moved.evaluate(node => node.contains(document.activeElement))).toBe(true);
      await moved.getByRole('button', { name: 'Close panel' }).click();
      await expect(opener).toBeFocused();
    }
    finally {
      await original.dispose();
    }
  });
}
