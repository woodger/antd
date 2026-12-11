// Reads the query callbacks and editor state from either published implementation.
import type { Page } from '@playwright/test';

export const mentionsQueryOwnerProfiles = [
  'none', 'key-replace', 'key-remove', 'validate-replace', 'validate-remove'
] as const;

/** Types a real key sequence so the second keyup can replace the owner. */
export async function observeMentionsQueryOwner(page: Page) {
  const editor = page.getByLabel('Search mentions', { exact: true });
  await editor.focus();
  await page.keyboard.type('@a');
  await page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));

  return page.evaluate(() => {
    const fixture = document.getElementById('mentions-query-owner-fixture');
    const input = fixture?.querySelector('textarea');
    const log = document.getElementById('mentions-query-owner-events');
    const rows = document.querySelectorAll('.ant-mentions-dropdown-menu-item, [role="option"]');
    return {
      revision: Number(fixture?.dataset.revision),
      text: input?.value ?? null,
      caret: input?.selectionStart ?? null,
      focused: Boolean(input && document.activeElement === input),
      options: [...rows].map(row => row.textContent?.trim()),
      events: JSON.parse(log?.textContent ?? 'null') as (number | string | null)[][]
    };
  });
}
