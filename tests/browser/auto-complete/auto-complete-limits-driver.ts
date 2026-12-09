// Measures the inherited collection settings in a single-value editor.
import type { Page } from '@playwright/test';

export const autoCompleteLimitsProfiles = ['plain', 'numeric', 'responsive'] as const;

/** Exercises the default value, a free-text edit, and a selection with the same editor. */
export async function observeAutoCompleteLimits(page: Page) {
  const editor = page.getByRole('combobox', { name: 'Limit query', exact: true });

  /** Reads the DOM, semantic metadata and callback trace without inspecting component state. */
  function state() {
    return editor.evaluate((input: HTMLInputElement | HTMLTextAreaElement) => {
      const root = input.closest('.ant-select');
      const limits = ['maxcount', 'maxtagcount', 'maxtagtextlength', 'maxtagplaceholder'];
      const log = document.getElementById('auto-complete-limits-events');

      return {
        tag: input.localName,
        value: input.value,
        focused: document.activeElement === input,
        open: input.getAttribute('aria-expanded') === 'true',
        props: [...root?.classList ?? []].find(name => name.startsWith('observed-limits-')) ?? null,
        leaked: limits.filter(name => input.hasAttribute(name) || root?.hasAttribute(name)),
        events: JSON.parse(log?.textContent ?? 'null') as (boolean | string)[][]
      };
    });
  }

  await editor.focus();
  const initial = await state();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText('a longer free-text query');
  await page.locator('[aria-label="Limit query"][aria-expanded="true"]')
    .waitFor({ state: 'attached' });
  const edited = await state();
  await page.getByRole('option', { name: 'Other choice', exact: true }).click();
  await page.locator('[aria-label="Limit query"][aria-expanded="false"]')
    .waitFor({ state: 'attached' });
  const selected = await state();

  return { initial, edited, selected };
}
