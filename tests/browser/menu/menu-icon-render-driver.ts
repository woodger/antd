// Replays changes to state-driven icon content in Menu and Dropdown.
import type { Page } from '@playwright/test';

export const menuIconProfiles = [
  { id: 'inline', direction: 'ltr', prefix: 'ant-menu' },
  { id: 'dropdown', direction: 'rtl', prefix: 'ant-dropdown-menu' }
] as const;
export type MenuIconProfile = (typeof menuIconProfiles)[number];
export const menuIconViewport = { width: 940, height: 720 };
export const menuIconPhases = [
  'composed', 'zero', 'false', 'null', 'undefined', 'empty-string', 'empty-array', 'local', 'branch'
] as const;
export type MenuIconPhase = (typeof menuIconPhases)[number];
export const menuIconValues = {
  zero: 0, false: false, null: null, undefined: undefined, 'empty-string': '', 'empty-array': []
} as const;

/** Samples visible rows independently of native buttons and popup containers. */
function readRenderedIcons(prefix: string) {
  const names = ['outer', 'inner', 'leaf', 'inherited', 'sibling', 'other'];
  return names.map(name => {
    const row = [...document.querySelectorAll<HTMLElement>(
      '.icon-probe-' + name + ' > [role=menuitem], .icon-probe-' + name + '[role=menuitem]'
    )].find(node => node.getClientRects().length && !node.closest('[aria-hidden=true]'));
    if (!row) {
      return { name };
    }

    return {
      name,
      text: row.textContent?.trim(),
      open: row.getAttribute('aria-expanded'),
      arrow: Boolean(row.querySelector('.' + prefix + '-submenu-arrow')),
      parts: [...row.querySelectorAll('[data-rendered-menu-icon]')].map(element => element.outerHTML)
    };
  });
}

/** Changes the renderer's inputs and exercises the existing open and select controls. */
export async function observeMenuIconRenders(page: Page, profile: MenuIconProfile) {
  const outer = page.locator('.icon-probe-outer > [role=menuitem]').filter({ visible: true });
  const inner = page.locator('.icon-probe-inner > [role=menuitem]').filter({ visible: true });
  const other = page.locator('.icon-probe-other[role=menuitem]').filter({ visible: true });
  const next = page.getByRole('button', { name: 'Next icon result', exact: true });
  await inner.waitFor();
  const original = await outer.elementHandle();
  await outer.focus();

  try {
    const frames = [{ phase: 'composed', rows: await page.evaluate(readRenderedIcons, profile.prefix) }];
    for (const phase of menuIconPhases.slice(1)) {
      await next.dispatchEvent('click');
      await page.waitForFunction(phase => {
        return document.getElementById('menu-icon-render')?.getAttribute('data-phase') === phase;
      }, phase);
      frames.push({ phase, rows: await page.evaluate(readRenderedIcons, profile.prefix) });
    }
    const focused = await outer.evaluate(node => document.activeElement === node);
    const sameTitle = await outer.evaluate((node, before) => node === before, original);

    await outer.dispatchEvent('click');
    await page.waitForFunction(() => {
      const row = document.querySelector('.icon-probe-outer > [role=menuitem]');
      return row?.getAttribute('aria-expanded') === 'false';
    });
    await other.dispatchEvent('click');
    await page.waitForFunction(() => {
      return document.getElementById('menu-icon-events')?.textContent?.includes('select:other');
    });
    await inner.waitFor({ state: 'hidden' });
    const rows = await page.evaluate(readRenderedIcons, profile.prefix);
    const events = await page.locator('#menu-icon-events').textContent();
    return { frames, focused, sameTitle, rows, events };
  }
  finally {
    await original.dispose();
  }
}
