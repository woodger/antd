import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ElementHandle, Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-tabs-more-prefix-reference.json' with { type: 'json' };
import { expect, test } from '../test';

type Frame = (typeof reference.cases)[number]['frames'][number];
type Original = (ElementHandle | null)[];

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Compares the classes contributed by the owners, including the empty prefix's state classes. */
function namespaced(classes: string[]) {
  const owners = ['alpha-more', 'beta-more', 'rc-dropdown', 'owner-tabs', 'next-tabs',
    'provider-more', 'custom-open', 'owned-overlay', 'ignored-motion'];
  return classes.filter(name => name.startsWith('-') || owners.some(owner =>
    (name === owner || name.startsWith(owner + '-')) && !name.endsWith('-css-var')
  )).sort();
}

/** Reads menu rows, focus, selection, and the exact class boundary during live updates. */
function snapshot(page: Page, original: Original | undefined) {
  return page.evaluate(original => {
    const trigger = document.getElementById('probe-tabs-more');
    if (!trigger) {
      throw new Error('Missing the Tabs More fixture trigger');
    }
    const menu = document.getElementById('probe-tabs-more-popup');
    const popup = menu?.closest<HTMLElement>('[data-ant-tabs-part="dropdown"]');
    const field = popup?.querySelector('textarea');
    const computed = popup && getComputedStyle(popup);
    const visible = Boolean(popup && !popup.hidden && computed?.display !== 'none');
    const activeId = menu?.getAttribute('aria-activedescendant');
    const active = activeId ? document.getElementById(activeId) : undefined;
    const activeKey = active && menu?.contains(active)
      ? active.getAttribute('data-tabs-overflow-key') ?? activeId : activeId;
    const rows = menu?.querySelectorAll<HTMLElement>('[role="option"]') ?? [];
    const options = Array.from(rows, option => ({
      key: option.dataset.tabsOverflowKey ?? '',
      label: option.textContent?.trim() ?? '',
      classes: Array.from(option.parentElement?.classList ?? []),
      remove: option.nextElementSibling?.className ?? null,
      disabled: option.getAttribute('aria-disabled')
    }));
    return {
      button: {
        text: trigger.textContent?.trim() ?? '', classes: [...trigger.classList],
        expanded: trigger.getAttribute('aria-expanded') ?? '',
        controls: trigger.getAttribute('aria-controls') ?? '',
        direction: getComputedStyle(trigger).direction
      },
      surface: popup && menu && field ? {
        classes: [...popup.classList],
        arrow: popup.querySelector('[data-ant-tabs-part="dropdown-arrow"]')?.className ?? '',
        visible, marker: computed?.getPropertyValue('--more-probe').trim() ?? '',
        menu: { classes: [...menu.classList], id: menu.id, active: activeKey ?? null },
        options: visible ? options : [],
        field: { text: field.value, selection: [field.selectionStart, field.selectionEnd],
          focused: document.activeElement === field },
        same: original?.map((node, index) => node === [trigger, popup, menu, field][index]) ?? []
      } : null,
      changes: JSON.parse(document.getElementById('probe-events')?.textContent ?? '[]') as string[][],
      motion: (Reflect.get(window, 'morePrefixMotion') as string[][] | undefined) ?? []
    };
  }, original);
}

type Snapshot = Awaited<ReturnType<typeof snapshot>>;

/** Resolves source IDs to choice keys. Svelte keeps its established encoded DOM IDs. */
function sourceSnapshot(frame: Frame, motion: string[][]): Snapshot {
  const surface = frame.surface;
  return {
    button: frame.button,
    surface: surface ? {
      ...surface,
      menu: {
        ...surface.menu,
        // Source caches the closed list. Native clears its active ID when closing.
        active: surface.visible
          ? surface.menu.active?.slice(surface.menu.id.length + 1) ?? null : null
      },
      options: surface.visible ? surface.options.map(({ id, ...option }) => ({
        ...option,
        key: id.slice(surface.menu.id.length + 1),
        // Native gives hover feedback through CSS on the row.
        classes: option.classes.filter(name => !name.endsWith('-menu-item-active'))
      })) : []
    } : null,
    changes: frame.changes, motion
  };
}

/** Projects the reference to the native menu boundary, preserving live selection and all names. */
function project(frame: Snapshot) {
  const surface = frame.surface;
  return {
    button: { ...frame.button, classes: namespaced(frame.button.classes) },
    surface: surface ? {
      ...surface, classes: namespaced(surface.classes),
      arrow: surface.arrow && namespaced(surface.arrow.split(/\s+/)).join(' '),
      menu: { ...surface.menu, classes: namespaced(surface.menu.classes) },
      options: surface.options.map(option => ({
        ...option, classes: namespaced(option.classes),
        remove: option.remove && namespaced(option.remove.split(/\s+/)).join(' ')
      }))
    } : null,
    changes: frame.changes, motion: frame.motion
  };
}

/** Mirrors reference actions through native UI and owner updates. */
async function act(page: Page, action: string) {
  const button = page.locator('#probe-tabs-more');
  switch (action) {
    case 'initial': return;
    case 'open':
    case 'close':
    case 'reopen': return button.click();
    case 'navigate': return button.press('ArrowDown');
    case 'draft': {
      const field = page.getByRole('textbox', { name: 'More draft' });
      await field.fill('retained draft');
      return field.evaluate(node => (node as HTMLTextAreaElement).setSelectionRange(3, 8));
    }
    case 'remove':
      return page.locator('[data-ant-tabs-part="dropdown-menu-item-remove"][data-tabs-overflow-key="beta"]')
        .click();
    case 'choose':
      return page.locator('[role="option"][data-tabs-overflow-key="beta"]').click();
    default:
      return page.locator('#to-' + action).dispatchEvent('click');
  }
}

/** Records the actual CSS clock so a class match without animation cannot pass. */
function observeMotion(page: Page) {
  return page.evaluate(() => {
    const clocks: string[][] = [];
    Reflect.set(window, 'morePrefixMotion', clocks);
    document.addEventListener('animationstart', event => {
      if (event.animationName !== 'probe-more-clock' || !(event.target instanceof HTMLElement)) {
        return;
      }
      const phase = [...event.target.classList].find(name => name.endsWith('-active'));
      if (phase) clocks.push([phase, event.animationName]);
    });
  });
}

for (const { profile, frames } of reference.cases) {
  test(`Tabs More prefix follows the ${profile.id} reference`, async ({ page }) => {
    await page.goto('/tabs-more-prefix.html?profile=' + profile.id);
    if (profile.id === 'motion') await observeMotion(page);
    const button = page.locator('#probe-tabs-more');
    const popup = page.locator('[data-ant-tabs-part="dropdown"]');
    const menu = page.locator('#probe-tabs-more-popup');
    const field = popup.getByRole('textbox', { name: 'More draft', includeHidden: true });
    const motion: string[][] = [];
    let original: Original | undefined;
    await expect(button).toBeVisible();

    for (const frame of frames) {
      await act(page, frame.action);
      if (frame.surface && !original) {
        original = await Promise.all([button, popup, menu, field].map(node => node.elementHandle()));
      }
      motion.push(...frame.motion);
      const expected = project(sourceSnapshot(frame, motion));

      await expect.poll(async () => project(await snapshot(page, original)), {
        message: frame.action
      }).toEqual(expected);
      if (frame.action === 'remove') {
        await expect(menu.getByRole('button', { name: 'Remove hidden tab' }).first()).toBeFocused();
      }
    }
  });
}

test('Tabs keeps an uncontrolled choice when the owner updates other props', async ({ page }) => {
  await page.goto('/tabs-more-prefix.html');
  await page.getByRole('button', { name: 'More tabs', exact: true }).click();
  await page.getByRole('option', { name: 'Beta overflow tab', exact: true }).click();
  const selected = page.getByRole('tab', { name: 'Beta overflow tab', selected: true });
  const panel = page.getByRole('tabpanel', { name: 'Beta overflow tab' });
  await expect(selected).toBeVisible();
  const panelNode = await panel.elementHandle();

  await page.locator('#to-owner').dispatchEvent('click');

  await expect(selected).toBeVisible();
  await expect(panel).toHaveText('Panel for beta');
  expect(await panel.evaluate((node, before) => node === before, panelNode)).toBe(true);
  await expect(page.locator('#probe-events')).toHaveText(JSON.stringify([['tab', 'beta'], ['change', 'beta']]));
});

test('Tabs hydrates the custom More shell and keeps it through a prefix update', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-more-prefix-'));
  const configFile = new URL('../vite.config.ts', import.meta.url);
  const serverFixture = new URL('../fixtures/tabs-more-prefix.server.ts', import.meta.url);
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(configFile), appType: 'custom', cacheDir,
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null }
    });
    const { renderTabsMorePrefix } = await server.ssrLoadModule(fileURLToPath(serverFixture));
    const { body, head }: { body: string; head: string; } = renderTabsMorePrefix();
    await page.goto('/tabs-more-prefix.html?hydrate');
    const root = page.locator('#root');
    await expect(root).toHaveAttribute('data-hydration-ready', 'true');
    await root.evaluate((node, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, { body, head });
    const surface = page.locator('[data-ant-tabs-part="dropdown"]');
    const initial = await surface.elementHandle();
    await expect(surface).toBeHidden();
    await expect(surface).toHaveClass(/\balpha-more\b/);

    await root.dispatchEvent('hydrate-tabs-more-prefix');
    await expect(root).toHaveAttribute('data-hydrated', 'true');
    const field = surface.getByRole('textbox', { name: 'More draft' });
    await field.fill('kept');
    await page.locator('#to-beta').dispatchEvent('click');

    await expect(surface).toHaveClass(/\bbeta-more\b/);
    await expect(surface.getByRole('listbox', { name: 'Hidden tabs' }))
      .toHaveClass(/\bowner-tabs-dropdown-menu\b/);
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('kept');
    expect(await surface.evaluate((node, before) => node === before, initial)).toBe(true);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
