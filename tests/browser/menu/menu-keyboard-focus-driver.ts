import type { Page } from '@playwright/test';

export interface MenuKeyboardFocusCase {
  id: string;
  mode: 'horizontal' | 'vertical';
  openKey: 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
  moveKey?: 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
  moveAfter?: number;
  owner?: 'deferred' | 'reject';
  dropdown?: boolean;
  rtl?: boolean;
}

export const menuKeyboardFocusCases: MenuKeyboardFocusCase[] = [
  { id: 'horizontal-next', mode: 'horizontal', openKey: 'ArrowDown', moveKey: 'ArrowRight' },
  { id: 'horizontal-next-after-frame', mode: 'horizontal', openKey: 'ArrowDown', moveKey: 'ArrowRight',
    moveAfter: 36 },
  { id: 'horizontal-next-on-lookup-frame', mode: 'horizontal', openKey: 'ArrowDown',
    moveKey: 'ArrowRight', moveAfter: 80 },
  { id: 'vertical-next', mode: 'vertical', openKey: 'ArrowRight', moveKey: 'ArrowDown' },
  { id: 'vertical-no-parent', mode: 'vertical', openKey: 'ArrowRight', moveKey: 'ArrowLeft' },
  { id: 'dropdown-next', mode: 'vertical', openKey: 'ArrowRight', moveKey: 'ArrowDown', dropdown: true },
  { id: 'dropdown-deferred', mode: 'vertical', openKey: 'ArrowRight', owner: 'deferred', dropdown: true },
  { id: 'controlled-deferred', mode: 'horizontal', openKey: 'ArrowDown', owner: 'deferred' },
  { id: 'controlled-rejected', mode: 'horizontal', openKey: 'ArrowDown', owner: 'reject' },
  { id: 'rtl-deferred', mode: 'vertical', openKey: 'ArrowLeft', owner: 'deferred', rtl: true }
];

export const keyboardFocusItems = [
  { key: 'branch', label: 'Branch', children: [
    { key: 'disabled-child', label: 'Unavailable', disabled: true },
    { key: 'leaf', label: 'Leaf' }
  ] },
  { key: 'sibling', label: 'Sibling' }
];

/** Sends real key events before releasing the animation frames they may schedule. */
export async function observeMenuKeyboardFocus(page: Page, profile: MenuKeyboardFocusCase) {
  const title = page.getByRole('menuitem').filter({ hasText: /^Branch$/ });
  await title.waitFor();
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await title.focus();
  const initial = await readMenuFocus(page);

  await page.keyboard.press(profile.openKey);
  let beforeMove;
  if (profile.moveAfter !== undefined) {
    await page.clock.runFor(profile.moveAfter);
    beforeMove = await readMenuFocus(page);
  }
  if (profile.moveKey) {
    await page.keyboard.press(profile.moveKey);
  }
  await page.clock.runFor(192);

  return { initial, ...(beforeMove ? { beforeMove } : {}), settled: await readMenuFocus(page) };
}

/** Reads public callbacks, ARIA disclosure, and the focused row across portals. */
function readMenuFocus(page: Page) {
  return page.evaluate(() => {
    const output = document.getElementById('menu-keyboard-focus-events');
    if (!output?.textContent) {
      throw new Error('Missing Menu keyboard focus events');
    }

    const expanded = Array.from(document.querySelectorAll('[role="menuitem"][aria-expanded="true"]'));
    const focus = document.activeElement?.closest('[role="menuitem"]');
    return {
      open: expanded.map(title => title.textContent?.trim()),
      focus: focus?.textContent?.trim() ?? null,
      events: JSON.parse(output.textContent) as unknown[]
    };
  });
}
