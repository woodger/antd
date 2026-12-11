import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ElementHandle, Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-tabs-direction-reference.json' with { type: 'json' };
import { expect, test } from '../test';

type PopupNodes = (ElementHandle | null)[];

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Reads the actual navigation side, current label, and committed popup identity. */
function snapshot(page: Page, before: ElementHandle | null, popupNodes: PopupNodes | undefined) {
  return page.evaluate(({ before, popupNodes }) => {
    const root = document.getElementById('probe-tabs');
    const nav = root?.querySelector('.ant-tabs-nav');
    const body = root?.querySelector('.ant-tabs-body-holder');
    if (!root || !nav || !body) {
      throw new Error('Missing Tabs direction fixture parts');
    }
    const navBox = nav.getBoundingClientRect();
    const bodyBox = body.getBoundingClientRect();
    const navSide = navBox.right <= bodyBox.left + 1 ? 'left'
      : navBox.left >= bodyBox.right - 1 ? 'right'
      : navBox.bottom <= bodyBox.top + 1 ? 'top'
      : navBox.top >= bodyBox.bottom - 1 ? 'bottom' : 'overlap';
    const bar = Array.from(nav.classList);
    const focused = document.activeElement;
    const selected = root.querySelector('[role="tab"][aria-selected="true"]');
    const list = document.getElementById('probe-tabs-more-popup');
    const popup = list?.closest('[data-ant-tabs-part="dropdown"]');
    const field = popup?.querySelector('textarea');

    return {
      root: Array.from(root.classList).filter(name =>
        /^ant-tabs-(?:rtl|right|left|top|bottom)$|^semantic-/.test(name)).sort(),
      dir: getComputedStyle(root).direction, navSide, raw: root.getAttribute('direction'),
      bar: {
        rtl: bar.find(name => name.startsWith('probe-bar-'))?.slice('probe-bar-'.length),
        position: bar.find(name => name.startsWith('probe-position-'))?.slice('probe-position-'.length)
      },
      focused: focused?.getAttribute('role') === 'tab' ? focused.textContent?.trim() : null,
      selected: selected?.textContent?.trim(),
      popup: popup && field ? {
        rtl: popup.classList.contains('ant-tabs-dropdown-rtl'),
        field: field.value, focused: focused === field,
        caret: [field.selectionStart, field.selectionEnd],
        same: [popup === popupNodes?.[0], field === popupNodes?.[1]]
      } : null,
      events: JSON.parse(document.getElementById('events')?.textContent ?? '[]') as string[][],
      same: root === before
    };
  }, { before, popupNodes });
}

/** React's focus announcement is separate from the choice label in the Svelte contract. */
function sourceLabel(value: string | null) {
  return value?.replace(/^Tab \d+ of \d+/, '').trim() ?? null;
}

/** Applies changes to the owner while retaining focus during updates. */
async function act(page: Page, action: string) {
  switch (action) {
    case 'initial': return;
    case 'open': return page.locator('#probe-tabs-more').click();
    case 'draft': {
      const field = page.getByRole('textbox', { name: 'Dir draft' });
      await field.fill('retained');
      return field.evaluate(node => (node as HTMLTextAreaElement).setSelectionRange(1, 4));
    }
    case 'focus': return page.getByRole('tab', { name: 'First', exact: true }).focus();
    case 'right': return page.keyboard.press('ArrowRight');
    case 'select': return page.keyboard.press('Enter');
    default: return page.locator('#to-' + action).dispatchEvent('click');
  }
}

for (const { profile, frames } of reference.cases) {
  test(`Tabs direction follows the ${profile.id} reference`, async ({ page }) => {
    await page.goto('/tabs-direction.html?profile=' + profile.id);
    const root = page.locator('#probe-tabs');
    const original = await root.elementHandle();
    const popup = page.locator('[data-ant-tabs-part="dropdown"]');
    const field = popup.getByRole('textbox', { name: 'Dir draft' });
    let popupNodes: PopupNodes | undefined;

    for (const { action, ...frame } of frames) {
      await act(page, action);
      if (frame.popup && !popupNodes) {
        popupNodes = await Promise.all([popup.elementHandle(), field.elementHandle()]);
      }
      await expect.poll(() => snapshot(page, original, popupNodes), { message: action }).toEqual({
        ...frame, root: [...frame.root].sort(),
        focused: sourceLabel(frame.focused), selected: sourceLabel(frame.selected)
      });
      await expect(root).toHaveAttribute('dir', frame.dir);
    }
  });
}

test('Tabs hydrates with a local RTL direction and keeps the root on a live update', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-tabs-direction-'));
  const configFile = new URL('../vite.config.ts', import.meta.url);
  const serverFixture = new URL('../fixtures/tabs-direction.server.ts', import.meta.url);
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(configFile), appType: 'custom', cacheDir,
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null }
    });
    const { renderTabsDirection } = await server.ssrLoadModule(fileURLToPath(serverFixture));
    const { body, head }: { body: string; head: string; } = renderTabsDirection({
      id: 'horizontal', start: 'rtl', provider: 'ltr'
    });
    await page.goto('/tabs-direction.html?profile=horizontal&hydrate');
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration-ready', 'true');
    await target.evaluate((node, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, { body, head });
    const root = page.locator('#probe-tabs');
    const original = await root.elementHandle();
    const status = root.getByRole('status');
    await expect(status).toBeEmpty();
    const originalStatus = await status.elementHandle();

    await target.dispatchEvent('hydrate-tabs-direction');
    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await expect(root).toHaveAttribute('dir', 'rtl');
    const first = page.getByRole('tab', { name: 'First', exact: true });
    await first.press('ArrowRight');
    const last = page.getByRole('tab', { name: 'Last wide header', exact: true });
    await expect(last).toBeFocused();
    await expect(status).toHaveText('Tab 3 of 3');
    expect(await status.evaluate((node, before) => node === before, originalStatus)).toBe(true);
    await page.locator('#to-ltr').dispatchEvent('click');

    await expect(root).toHaveAttribute('dir', 'ltr');
    await expect(last).toBeFocused();
    expect(await root.evaluate((node, before) => node === before, original)).toBe(true);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
