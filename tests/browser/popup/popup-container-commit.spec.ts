import type { Locator } from '@playwright/test';
import observation from '../../reference/ant-design-popup-container-commit-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: observation.reference.viewport, reducedMotion: 'reduce' });

/** Reads the mounted host for the currently visible surface. */
function targetOf(panel: Locator) {
  return panel.evaluate(node => node.closest('[data-commit-host]')?.id ?? null);
}

for (const sample of observation.cases) {
  const update = sample.replace ? 'replaced' : 'added';
  test(`${sample.family} finds a same-update host ${update} ${sample.order} the trigger`, async ({ page }) => {
    const query = new URLSearchParams({
      fixture: 'popup-container-commit', family: sample.family, order: sample.order
    });
    if (sample.replace) query.set('replace', '');
    await page.goto('/?' + query);

    const panel = page.locator('.popup-commit-surface').filter({ visible: true });
    const editor = page.getByRole('combobox');
    const draft = panel.getByRole('textbox', { name: 'Popup draft', exact: true });
    if (sample.initial !== null) {
      await expect(panel.getByText('Initial popup', { exact: true })).toBeVisible();
      await expect.poll(() => targetOf(panel)).toBe(sample.initial);
      if (sample.family === 'popover') {
        await draft.fill('Retained draft');
        await draft.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 7));
      }
      else {
        await editor.focus();
      }
    }
    else {
      await expect(panel).toHaveCount(0);
    }

    const original = sample.initial !== null ? await panel.elementHandle() : undefined;
    try {
      await page.locator('#popup-commit-update').evaluate((button: HTMLButtonElement) => button.click());
      await expect(panel.getByText('Updated popup', { exact: true })).toBeVisible();
      await expect.poll(() => targetOf(panel)).toBe(sample.updated);
      if (sample.replace) await expect(page.locator('#popup-commit-old')).toHaveCount(0);

      if (original) {
        await expect.poll(() => panel.evaluate((node, previous) => node === previous, original)).toBe(true);
        if (sample.family === 'popover') {
          await expect(draft).toHaveValue('Retained draft');
          expect(await draft.evaluate((input: HTMLInputElement) => [
            input.selectionStart, input.selectionEnd
          ])).toEqual([2, 7]);
          if (!sample.replace) await expect(draft).toBeFocused();
        }
        else {
          await expect(editor).toBeFocused();
        }
        if (sample.replace) {
          // A deliberate blur in the new host still closes the panel.
          await draft.focus();
          await draft.evaluate((input: HTMLInputElement) => input.blur());
        }
        else {
          await page.keyboard.press('Escape');
        }
        await expect(panel).toHaveCount(0);
      }
    }
    finally {
      await original?.dispose();
    }
  });
}
