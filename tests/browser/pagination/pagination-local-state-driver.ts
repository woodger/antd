// Compares committed pager state after the owner replaces a props spread.
import type { Page } from '@playwright/test';

type PaginationAction = 'next' | 'previous' | 'twenty' | 'fifty' | 'quick-blur';

interface PaginationLocalStateCase {
  id: string;
  total: number;
  defaultCurrent?: number;
  ownUndefined?: boolean;
  replaceOnSize?: boolean;
  quick?: boolean;
  actions: readonly PaginationAction[];
}

export const paginationLocalStateCases: readonly PaginationLocalStateCase[] = [
  { id: 'page-and-size', total: 50, actions: ['next', 'twenty', 'next'] },
  {
    id: 'clamped-size', total: 200, defaultCurrent: 13, ownUndefined: true, replaceOnSize: true,
    actions: ['twenty', 'previous', 'fifty']
  },
  { id: 'quick-blur', total: 100, quick: true, actions: ['quick-blur', 'next'] }
];

/** Locates the same pager list in both frameworks. */
export function localPager(page: Page) {
  return page.locator('#pagination-local-state .ant-pagination');
}

/** Replays native navigation, size selection, or a quick jump committed on blur. */
export async function actOnLocalPager(page: Page, action: PaginationAction) {
  const root = localPager(page);
  switch (action) {
    case 'next': return root.locator('.ant-pagination-next button').click();
    case 'previous': return root.locator('.ant-pagination-prev button').click();
    case 'quick-blur':
      await root.locator('.ant-pagination-options-quick-jumper input').fill('4');
      return page.getByRole('button', { name: 'Leave the pager', exact: true }).click();
    case 'twenty':
    case 'fifty':
      await root.getByRole('combobox', { name: 'Page size', exact: true }).click();
      return page.getByRole('option', { name: action === 'twenty' ? 'Twenty' : 'Fifty', exact: true })
        .click();
  }
}

/** Reads the active item, displayed size and callbacks from the real mounted component. */
export function readLocalPager(page: Page) {
  return localPager(page).evaluate(pager => {
    const events = document.getElementById('pagination-local-events');
    const revision = [...pager.classList].find(name => name.startsWith('pager-revision-'));
    const focus = document.activeElement;
    const focusTargets = {
      size: '.ant-pagination-options [role="combobox"]',
      next: '.ant-pagination-next button',
      previous: '.ant-pagination-prev button',
      page: '.ant-pagination-item-active',
      outside: '#leave-pager'
    };
    const focusedControl = Object.entries(focusTargets).find(([, selector]) => focus?.closest(selector));

    return {
      page: pager.querySelector('.ant-pagination-item-active')?.textContent?.trim() ?? null,
      size: pager.querySelector('.ant-select-content')?.textContent?.trim() ?? null,
      draft: pager.querySelector<HTMLInputElement>('.ant-pagination-options-quick-jumper input')
        ?.value ?? null,
      focus: focusedControl?.[0] ?? null,
      revision: Number(revision?.slice('pager-revision-'.length) ?? 0),
      events: JSON.parse(events?.textContent ?? '[]') as unknown[][]
    };
  });
}
