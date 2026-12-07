import type { Page } from '@playwright/test';

export const breadcrumbRendererViewport = { width: 1152, height: 780 };
export const breadcrumbRendererParams = { id: 0, group: 'a b' };
export const breadcrumbRendererItems = [
  { key: 0, path: '/workspace', title: 'Workspace' },
  { key: 'omitted', path: 'archived', title: 'Omitted page' },
  { key: 'separator', type: 'separator', path: '', separator: ':' },
  { key: 'menu', path: 'project/:id/:id', href: '#ignored', title: 'Project :id',
    menu: { items: [{ key: 'details', path: '/details', label: 'Open Details' }] } },
  { key: 'false', href: '#bool', title: 'Boolean result' },
  { key: 'empty', path: ':group', title: 'Empty result' },
  { key: 'array', href: '#array', title: 'Array result' },
  { key: 'last', title: 'Last output' }
] as const;

/** Reads the emitted list, visible trigger content, and the current menu command. */
function readFrame(page: Page, step: string) {
  return page.evaluate(step => {
    const list = document.querySelector('#rendered-trail ol');
    if (!list) throw new Error('Missing the rendered breadcrumb');

    const entries = Array.from(list.children, item => {
      const slot = item.querySelector('.ant-breadcrumb-overlay-link') ?? item;
      const link = slot.querySelector('a');
      return {
        kind: item.classList.contains('ant-breadcrumb-separator') ? 'separator' : 'item',
        text: slot.textContent?.trim() ?? '', href: link?.getAttribute('href') ?? null,
        overlay: slot !== item, offset: getComputedStyle(item).outlineOffset
      };
    });
    const menu = Array.from(document.querySelectorAll('.ant-dropdown-menu'))
      .find(panel => panel.getClientRects().length > 0);
    const command = menu?.querySelector('a[href$="/details"]');
    const row = command?.closest('[role="menuitem"]');
    return {
      step, entries, hash: location.hash,
      menu: command ? { href: command.getAttribute('href'), text: command.textContent?.trim(),
        focused: row?.contains(document.activeElement) ?? false } : null,
      events: JSON.parse(document.querySelector('#breadcrumb-renderer-events')?.textContent ?? '[]')
    };
  }, step);
}

/** Replays value updates, native navigation, and menu actions in the same order. */
export async function observeBreadcrumbRenderer(page: Page) {
  const owner = page.locator('#breadcrumb-renderer-owner');
  const trail = owner.locator('#rendered-trail');
  const arrow = trail.locator('[data-value-arrow]');
  const popup = page.getByRole('menu', { name: 'Related pages', exact: true });
  const command = popup.getByRole('menuitem', { name: 'Open Details', exact: true });

  /** Changes owner settings without pulling focus from the dropdown. */
  function control(label: string) {
    return owner.getByRole('button', { name: label, exact: true }).dispatchEvent('click');
  }

  await trail.locator('[data-rendered-home]').waitFor();
  const frames = [await readFrame(page, 'initial items')];

  await arrow.click();
  await command.focus();
  frames.push(await readFrame(page, 'open passive menu'));

  await control('Update breadcrumb params');
  frames.push(await readFrame(page, 'update open menu'));

  await popup.locator('a[href$="/details"]').click();
  await popup.waitFor({ state: 'hidden' });
  await page.waitForFunction(() => location.hash.endsWith('/details'));
  frames.push(await readFrame(page, 'choose command'));

  await control('Use empty title');
  await arrow.click();
  await command.focus();
  frames.push(await readFrame(page, 'empty title with menu'));
  await arrow.click();
  await popup.waitFor({ state: 'hidden' });

  await control('Use authored trigger');
  await trail.locator('[data-rendered-menu]').click();
  await command.focus();
  await page.waitForFunction(() => location.hash === '#authored-42');
  frames.push(await readFrame(page, 'authored trigger'));
  await arrow.click();
  await popup.waitFor({ state: 'hidden' });

  await control('Reveal omitted item');
  frames.push(await readFrame(page, 'replace item presence'));

  return frames;
}
