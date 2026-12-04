// Compares pointer selection after the same external opening in both implementations.
import type { Page } from '@playwright/test';
import type { SelectOptionFocusTarget } from '../fixtures/select-option-focus-cases';

/** Samples focus, the owner's visible state, and the selected values after the update. */
async function snapshot(page: Page) {
  return page.evaluate(async () => {
    await new Promise<void>(resolve => requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    }));

    const owner = document.getElementById('select-open-toggle');
    const editor = document.querySelector('[role="combobox"][aria-label="Open choice"]');
    const focused = document.activeElement;
    const changes = document.getElementById('select-open-changes')?.textContent;
    const requests = document.getElementById('select-open-events')?.textContent;
    return {
      focus: focused === owner ? 'owner' : focused === editor ? 'editor' : focused?.tagName,
      expanded: editor?.getAttribute('aria-expanded') === 'true',
      value: changes ? JSON.parse(changes) as string | string[] : null,
      requests: JSON.parse(requests ?? '[]') as boolean[]
    };
  });
}

/** Opens through the owner and chooses the first visible option by click. */
export async function observeSelectOptionFocus(page: Page, focus: SelectOptionFocusTarget) {
  await page.locator('#select-open-toggle').click();
  if (focus === 'editor') {
    await page.getByRole('combobox', { name: 'Open choice', exact: true }).focus();
  }

  const option = page.locator('.ant-select-dropdown .ant-select-item-option')
    .filter({ hasText: 'Alpha' });
  await option.waitFor();
  const before = await snapshot(page);
  await option.click();

  return { before, after: await snapshot(page) };
}
