// Compares committed pager state after the owner replaces a props spread.
import type { Page } from '@playwright/test';

type PaginationAction = 'next' | 'previous' | 'twenty' | 'fifty' | 'quick-blur'
  | 'edit-page' | 'reduce' | 'enter' | 'left' | 'up' | 'down'
  | 'quick-next' | 'draft' | 'shrink' | 'restore' | 'confirm';

interface PaginationLocalStateCase {
  id: string;
  total: number;
  defaultCurrent?: number;
  ownUndefined?: boolean;
  replaceOnSize?: boolean;
  quick?: boolean | { goButton: true; };
  hideOnSinglePage?: boolean;
  prefixCls?: string;
  simple?: boolean;
  reducedTotal?: number;
  reducedSize?: number;
  actions: readonly PaginationAction[];
}

export const paginationLocalStateCases: readonly PaginationLocalStateCase[] = [
  { id: 'page-and-size', total: 50, actions: ['next', 'twenty', 'next'] },
  {
    id: 'clamped-size', total: 200, defaultCurrent: 13, ownUndefined: true, replaceOnSize: true,
    actions: ['twenty', 'previous', 'fifty']
  },
  { id: 'quick-blur', total: 100, quick: true, actions: ['quick-blur', 'next'] },
  {
    id: 'quick-retain', total: 100, reducedTotal: 10, quick: { goButton: true }, hideOnSinglePage: false,
    actions: ['draft', 'shrink', 'restore', 'confirm']
  },
  {
    id: 'quick-remount', total: 100, reducedTotal: 10, quick: { goButton: true }, hideOnSinglePage: true,
    actions: ['draft', 'shrink', 'restore', 'confirm']
  },
  {
    id: 'simple-enter', simple: true, total: 100, reducedTotal: 10,
    actions: ['edit-page', 'reduce', 'enter', 'restore', 'down']
  },
  {
    id: 'simple-caret', simple: true, total: 100, reducedSize: 50,
    actions: ['edit-page', 'reduce', 'left', 'enter']
  },
  {
    id: 'simple-step', simple: true, total: 100, reducedTotal: 20,
    actions: ['edit-page', 'reduce', 'up', 'down']
  },
  {
    id: 'quick-prefix', total: 100, prefixCls: 'pages.alt', quick: true,
    actions: ['quick-next', 'quick-blur']
  }
];

/** Locates the same pager list in both frameworks. */
export function localPager(page: Page) {
  return page.locator('#pagination-local-state ul[class*="pager-revision-"]');
}

/** Replays native navigation, size selection, or a quick jump committed on blur. */
export async function actOnLocalPager(
  page: Page,
  action: PaginationAction,
  prefix = 'ant-pagination'
) {
  const root = localPager(page);
  const simple = root.locator(`[class~="${prefix}-simple-pager"] input`);
  const quick = root.locator(`[class~="${prefix}-options-quick-jumper"]`);
  const editor = quick.locator('input');
  const next = root.locator(`[class~="${prefix}-next"] button`);

  switch (action) {
    case 'edit-page': return simple.fill('9');
    // The owner updates the range without taking focus or triggering an input blur.
    case 'reduce': return page.locator('#shrink-pager').dispatchEvent('click');
    case 'enter': return simple.press('Enter');
    case 'left': return simple.press('ArrowLeft');
    case 'up': return simple.press('ArrowUp');
    case 'down': return simple.press('ArrowDown');
    case 'draft': return editor.fill('4');
    case 'shrink': return page.locator('#shrink-pager').click();
    case 'restore': return page.locator('#restore-pager').click();
    case 'confirm': return quick.locator('button').click();
    case 'quick-next':
      await editor.fill('4');
      return next.click();
    case 'next': return next.click();
    case 'previous': return root.locator(`[class~="${prefix}-prev"] button`).click();
    case 'quick-blur':
      await editor.fill('4');
      return page.getByRole('button', { name: 'Leave the pager', exact: true }).click();
    case 'twenty':
    case 'fifty':
      await root.getByRole('combobox', { name: 'Page size', exact: true }).click();
      return page.getByRole('option', { name: action === 'twenty' ? 'Twenty' : 'Fifty', exact: true })
        .click();
  }
}

/** Reads the active item, displayed size and callbacks from the real mounted component. */
export function readLocalPager(page: Page, prefix = 'ant-pagination') {
  return page.locator('#pagination-local-state').evaluate((owner, prefix) => {
    const base = '.' + CSS.escape(prefix);
    const pager = owner.querySelector('ul[class*="pager-revision-"]');
    const counter = pager?.querySelector(`${base}-simple-pager`);
    const events = document.getElementById('pagination-local-events');
    const revision = pager && [...pager.classList].find(name => name.startsWith('pager-revision-'));
    const focus = document.activeElement;
    const focusTargets = {
      simple: `${base}-simple-pager input`,
      size: `${base}-options [role="combobox"]`,
      next: `${base}-next button`,
      previous: `${base}-prev button`,
      page: `${base}-item-active`,
      outside: '#leave-pager'
    };
    const focusedControl = Object.entries(focusTargets).find(([, selector]) => focus?.closest(selector));

    return {
      ...(counter && {
        counter: counter.getAttribute('title'),
        input: counter.querySelector('input')?.value
      }),
      page: pager?.querySelector(`${base}-item-active`)?.textContent?.trim() ?? null,
      size: pager?.querySelector('.ant-select-content')?.textContent?.trim() ?? null,
      draft: pager?.querySelector<HTMLInputElement>(`${base}-options-quick-jumper input`)
        ?.value ?? null,
      focus: focusedControl?.[0] ?? null,
      revision: revision ? Number(revision.slice('pager-revision-'.length)) : null,
      events: JSON.parse(events?.textContent ?? '[]') as unknown[][]
    };
  }, prefix);
}
