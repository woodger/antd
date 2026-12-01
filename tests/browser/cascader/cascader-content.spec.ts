import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ElementHandle, Locator, Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-cascader-content-reference.json' with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

const selectedMark = '.selected-label [data-part="region"]';
type NodeHandles = { root: ElementHandle; input: ElementHandle | null; label: ElementHandle | null; };

/** Reads the active columns and the retained choices using their public content classes. */
function readFrame(root: Locator, mode: string, original: NodeHandles) {
  return root.evaluate((node, { mode, original, selectedMark }) => {
    const editor = node.querySelector('input');
    const panel = mode === 'panel';
    const popup = panel ? node : document.querySelector('.ant-cascader-dropdown:not([hidden])');
    const labels = node.querySelectorAll(
      '.selected-label, [data-cascader-tag]:not([aria-hidden="true"]) .ant-select-selection-item-content, '
      + '[data-cascader-rest]:not([aria-hidden="true"]) .ant-select-selection-item-content'
    );
    const label = node.querySelector(selectedMark);
    const details = (element: Element) => ({
      text: element.textContent,
      parts: Array.from(element.querySelectorAll('[data-part]'), child =>
        [child.getAttribute('data-part'), child.textContent])
    });
    const controls = Object.fromEntries(['prefix', 'placeholder', 'suffix', 'clear', 'selection-item-remove']
      .map(slot => {
        const elements = node.querySelectorAll('.ant-select-' + slot);
        const visible = Array.from(elements).filter(child => !child.closest('[aria-hidden="true"][data-cascader-tag]'));
        return [slot, visible.map(details)];
      }));
    const columns = Array.from(popup?.querySelectorAll('.ant-cascader-menu') ?? [], column =>
      Array.from(column.querySelectorAll(':scope > [data-path-key]'), row => {
        const content = row.querySelector('.ant-cascader-menu-item-content');
        const icons = row.querySelectorAll('[data-ant-cascader-expand-icon],[data-ant-cascader-loading-icon]');
        return {
          text: content?.textContent,
          markers: content ? details(content).parts : [],
          highlights: Array.from(content?.querySelectorAll('.ant-cascader-menu-item-keyword') ?? [],
            mark => mark.textContent),
          icons: Array.from(icons, details),
          selected: row.classList.contains('ant-cascader-menu-item-active')
        };
      })
    ).filter(column => column.length);
    const empty = popup?.querySelector('[data-part="empty"]')?.parentElement;
    const ledger = document.querySelector('#probe-cascader-events')?.textContent ?? '[]';
    return {
      labels: Array.from(labels, details), columns, controls, input: editor?.value ?? null,
      labelSame: label ? label === original.label : null,
      empty: empty?.textContent ?? null,
      focus: editor ? editor === document.activeElement : null,
      same: [node === original.root, editor === original.input],
      open: panel || Boolean(popup),
      events: JSON.parse(ledger) as unknown[][]
    };
  }, { mode, original, selectedMark });
}

/** Drives the public controls used during the reference capture. */
async function act(page: Page, root: Locator, mode: string, action: string) {
  const input = root.locator('input');
  const menu = mode === 'panel' ? root : page.locator('.ant-cascader-dropdown:visible');
  const row = (text: RegExp) => menu.locator('.ant-cascader-menu-item-content').filter({ hasText: text });
  switch (action) {
    case 'initial': return;
    case 'open':
    case 'reopen': return input.click();
    case 'parent': return row(/^NorthScope/).click();
    case 'choose': return row(mode === 'multiple' ? /^Bay / : /^East$/).click();
    case 'rename': return page.locator('#probe-rename').dispatchEvent('click');
    case 'search-array': return input.fill('NorthScope');
    case 'search-scalar': return input.fill('East');
    case 'search-choose':
      await input.press('ArrowDown');
      return input.press('Enter');
    case 'search-opaque': return input.fill('Updated');
    case 'search-to-string': return input.fill('[object Object]');
    case 'escape': return input.press('Escape');
    case 'load': return row(/^Remote$/).click();
    case 'clear': return root.locator('.ant-select-clear').click();
    case 'remove': return root.locator('.ant-select-selection-item-remove').first().click();
    default: throw new Error(`Unexpected Cascader action ${action}`);
  }
}

for (const { profile, frames, after } of reference.cases) {
  test(`Cascader renders structured options and controls in ${profile.mode} mode`, async ({ page }) => {
    await page.goto('/cascader-content.html?mode=' + profile.mode);
    const root = page.locator('.probe-control');
    const original: NodeHandles = {
      root: await root.elementHandle(),
      input: profile.mode === 'panel' ? null : await root.locator('input').elementHandle(),
      label: null
    };
    const events: unknown[][] = [];

    for (const { action, events: emitted, ...frame } of frames) {
      await act(page, root, profile.mode, action);
      events.push(...emitted);
      if (frame.labelSame && !original.label) {
        original.label = await root.locator(selectedMark).elementHandle();
      }

      await expect.poll(() => readFrame(root, profile.mode, original), { message: action })
        .toEqual({ ...frame, events });
      if (frame.labelSame) {
        const label = root.locator('.selected-label');
        await expect(label).toHaveCSS('display', frame.input ? 'none' : 'inline-flex');
      }
    }

    const entries = await page.locator('#probe-form').evaluate(form => {
      const data = new FormData(form as HTMLFormElement);
      return Array.from(data.entries());
    });
    expect(entries).toEqual(after);
  });
}

test('Cascader retains a styled placeholder through search and restores its display', async ({ page }) => {
  await page.goto('/cascader-content.html');
  const root = page.locator('.probe-control');
  const input = root.getByRole('combobox');
  const placeholder = root.locator('.ant-select-placeholder');
  const original = await placeholder.elementHandle();
  const display = await placeholder.evaluate(node => getComputedStyle(node).display);
  await expect(placeholder).toBeVisible();

  await input.fill('East');

  await expect(placeholder).toHaveCSS('display', 'none');
  expect(await placeholder.evaluate((node, before) => node === before, original)).toBe(true);
  await input.press('Escape');

  await expect(placeholder).toHaveCSS('display', display);
  await expect(placeholder).toHaveAttribute('style', /display:\s*inline-flex\s*!important/);
  await expect(input).toBeFocused();
});

test('Cascader hydrates structured popup rows on the server editor and keeps their callbacks',
  async ({ page }) => {
    const cacheDir = await mkdtemp(join(tmpdir(), 'antd-cascader-content-'));
    let server: ViteDevServer | undefined;

    try {
      server = await createServer({
        configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir
      });
      const module = fileURLToPath(new URL('../fixtures/cascader-content.server.ts', import.meta.url));
      const { renderCascaderContent } = await server.ssrLoadModule(module);
      const { body, head }: { body: string; head: string; } = renderCascaderContent();
      await page.goto('/cascader-content.html?hydrate');
      const target = page.locator('#root');
      await expect(target).toHaveAttribute('data-hydration-ready', 'true');
      await target.evaluate((node, { body, head }) => {
        document.head.insertAdjacentHTML('beforeend', head);
        node.innerHTML = body;
      }, { body, head });

      const root = page.locator('.probe-control');
      const input = root.getByRole('combobox');
      const marker = page.locator('.ant-cascader-dropdown [data-part="region"]');
      const [beforeInput, beforeMarker] = await Promise.all([input.elementHandle(), marker.elementHandle()]);
      await input.focus();
      await target.dispatchEvent('hydrate-cascader-content');

      await expect(target).toHaveAttribute('data-hydrated', 'true');
      await expect(marker).toBeVisible();
      await expect(input).toBeFocused();
      expect(await input.evaluate((node, before) => node === before, beforeInput)).toBe(true);
      expect(await marker.evaluate((node, before) => node === before, beforeMarker)).toBe(true);

      await act(page, root, 'single', 'parent');
      await act(page, root, 'single', 'choose');

      await expect(input).toBeFocused();
      await expect(root.locator('.selected-label')).toHaveText('NorthScope BadgeOnly 0 / East');
      await expect(page.locator('#probe-cascader-events'))
        .toHaveText(JSON.stringify([['load', [0], false], ['change', [0, 'east'], true], ['open', false]]));
    }
    finally {
      await server?.close();
      await rm(cacheDir, { recursive: true, force: true });
    }
  }
);
