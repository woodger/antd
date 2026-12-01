import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ElementHandle, Locator, Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-cascader-editor-reference.json' with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

const observedAttributes = [
  'name', 'data-authored-editor', 'rows', 'placeholder', 'id', 'type', 'aria-label',
  'autocomplete', 'class', 'role', 'aria-expanded', 'disabled', 'readonly'
];

/** Uses observable editor and form data while keeping each port's menu roles intact. */
function readFrame(root: Locator, before: { root: ElementHandle; editor: ElementHandle | null; }) {
  return root.evaluate((node, { before, observedAttributes }) => {
    const input = node.querySelector<HTMLInputElement | HTMLTextAreaElement>('input,textarea');
    const form = node.closest('form');
    if (!form) {
      throw new Error('Missing the Cascader fixture form');
    }
    const popup = document.querySelector('.ant-cascader-dropdown:not([hidden])');
    const data = new FormData(form);
    const ledger = document.querySelector('#probe-events')?.textContent ?? '[]';
    const rows = popup?.querySelectorAll('[role="menuitemcheckbox"]') ?? [];
    const options = Array.from(rows, row => {
      const content = row.querySelector('[data-ant-cascader-content],[data-ant-empty-part="description"]');
      return (content ?? row).textContent;
    });

    return {
      editor: input && {
        tag: input.tagName, value: input.value, defaultValue: input.defaultValue,
        focused: document.activeElement === input, selection: [input.selectionStart, input.selectionEnd],
        attributes: Object.fromEntries(observedAttributes.map(name => [name, input.getAttribute(name)])),
        inline: Array.from(input.style, key => [
          key, input.style.getPropertyValue(key), input.style.getPropertyPriority(key)
        ]),
        box: {
          width: input.getBoundingClientRect().width, height: input.getBoundingClientRect().height,
          position: getComputedStyle(input).position, rootHeight: node.getBoundingClientRect().height
        }
      },
      open: Boolean(popup), same: [node === before.root, input === before.editor],
      options, form: Array.from(data.entries()), events: JSON.parse(ledger) as unknown[][]
    };
  }, { before, observedAttributes });
}

/** Exercises the same actions against the native port as the UMD reference. */
async function act(page: Page, root: Locator, action: string) {
  const editor = root.locator('input,textarea');
  const menu = page.locator('.ant-cascader-dropdown:visible');
  switch (action) {
    case 'initial': return;
    case 'focus': return editor.click();
    case 'focus-closed': return editor.focus();
    case 'ArrowDown':
    case 'ArrowUp':
    case 'ArrowLeft':
    case 'ArrowRight':
    case 'Control+ArrowDown':
    case 'Enter':
    case 'Escape':
    case 'O':
    case 'Space': return editor.press(action);
    case 'type': return editor.fill('Ori');
    case 'type-rejected': return editor.fill('Other');
    case 'choose': return menu.getByRole('menuitemcheckbox', { name: 'Origin', exact: true }).click();
    case 'styles':
    case 'replace':
    case 'disable': return page.locator('#probe-' + action).dispatchEvent('click');
    case 'trigger': return root.locator('[data-authored-trigger]').click();
    case 'escape': return editor.press('Escape');
    case 'clear': return root.locator('.ant-select-clear').click();
    default: throw new Error(`Unexpected Cascader editor action ${action}`);
  }
}

for (const { profile, frames } of reference.cases) {
  test(`Cascader preserves the ${profile.id} editor contract of the reference`, async ({ page }) => {
    await page.goto('/cascader-editor.html?profile=' + profile.id);
    const root = page.locator('.probe-cascader');
    const editor = root.locator('input,textarea');
    const before = {
      root: await root.elementHandle(),
      editor: profile.id === 'trigger' ? null : await editor.elementHandle()
    };
    const events: unknown[][] = [];
    const refs: unknown[] = [];
    if (profile.id !== 'trigger' && profile.id !== 'tag') {
      refs.push([profile.id === 'keys-input' ? 'INPUT' : 'TEXTAREA', '96px']);
    }

    for (const frame of frames) {
      await act(page, root, frame.action);
      // Native emits one open change per transition. Source requests it from both key handlers.
      const repeatedOpen = frame.action === 'Enter' || frame.action === 'Space'
        ? frame.events.findLastIndex(([name, open]) => name === 'open' && open === true)
        : -1;
      events.push(...frame.events.filter((_, index) => index !== repeatedOpen));
      if (frame.action === 'replace') refs.push(null, ['INPUT', '125px']);
      const source = frame.editor;
      const attributes = source?.attributes as Record<string, string> | undefined;
      const expected = source && {
        ...source,
        attributes: Object.fromEntries(observedAttributes.map(name => [name, attributes?.[name] ?? null]))
      };

      // Compare the visible description without the decorative SVG title captured in React.
      const options = frame.options.map(label => label === 'No dataNo data' ? 'No data' : label);
      await expect.poll(() => readFrame(root, before), { message: frame.action }).toEqual({
        editor: expected, open: frame.open, options, same: frame.same, form: frame.form, events
      });
      await expect(page.locator('#probe-refs')).toHaveText(JSON.stringify(refs));
      if (profile.id !== 'trigger') {
        await expect(page.locator('#probe-bound')).toHaveText(source?.tag ?? '');
        await expect(editor).toHaveAttribute('aria-haspopup', 'menu');
      }
      if (profile.id.startsWith('keys-')) {
        const active = page.locator('.ant-cascader-dropdown:visible .ant-cascader-menu-item-active');
        if (frame.active === null) await expect(active).toHaveCount(0);
        else await expect(active).toHaveText(frame.active);
      }
      if (frame.action === 'Space') {
        const empty = page.getByRole('menuitemcheckbox', { name: 'No data', exact: true });
        await expect(empty).toBeDisabled();
      }
    }
  });
}

test('Cascader delegates focus and blur to a registered Snippet editor and restores the default input',
  async ({ page }) => {
    await page.goto('/cascader-editor.html?profile=snippet');
    const editor = page.getByRole('combobox', { name: 'Select path' });
    const original = await editor.elementHandle();

    await page.locator('#probe-focus').dispatchEvent('click');
    await expect(editor).toBeFocused();
    await editor.fill('Ori');
    await editor.press('ArrowDown');
    await editor.press('Enter');
    await expect(page.locator('.selected-label')).toHaveText('Origin');
    await expect.poll(() => editor.evaluate((node, before) => node === before, original)).toBe(true);
    await expect(editor).toBeFocused();
    await page.locator('#probe-blur').dispatchEvent('click');
    await expect(editor).not.toBeFocused();
    await expect(page.locator('#probe-events')).toContainText('delegate-blur');

    await page.locator('#probe-default').dispatchEvent('click');
    await expect(page.locator('#probe-bound')).toHaveText('INPUT');
    await expect(page.locator('#probe-field textarea')).toHaveCount(0);
    await expect(editor).toHaveValue('');
  }
);

test('Cascader releases the authored ref when its search owner removes the field', async ({ page }) => {
  await page.goto('/cascader-editor.html');
  const editor = page.getByRole('combobox', { name: 'Select path' });

  await page.locator('#probe-remove-on-search').click();
  await editor.fill('Ori');

  await expect(editor).toHaveCount(0);
  await expect(page.locator('body')).toContainText('Field removed');
  await expect(page.locator('#probe-bound')).toHaveText('');
  await expect(page.locator('#probe-refs')).toHaveText(JSON.stringify([['TEXTAREA', '96px'], null]));
  await expect(page.locator('#probe-events'))
    .toHaveText(JSON.stringify([['own-input', 'Ori'], ['search', 'Ori']]));
  await expect(page.locator('.ant-cascader-dropdown:visible')).toHaveCount(0);
});

test('Cascader strictly hydrates a textarea with its style, text, caret and menu intact', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-cascader-editor-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const serverFixture = new URL('../fixtures/cascader-editor.server.ts', import.meta.url);
    const { renderCascaderEditor } = await server.ssrLoadModule(fileURLToPath(serverFixture));
    const { body, head }: { body: string; head: string; } = renderCascaderEditor();
    await page.goto('/cascader-editor.html?profile=controlled&hydrate');
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration-ready', 'true');
    await target.evaluate((node, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, { body, head });
    const editor = page.locator('textarea');
    const original = await editor.elementHandle();
    await editor.focus();
    await editor.evaluate(node => (node as HTMLTextAreaElement).setSelectionRange(0, 1));
    await target.dispatchEvent('hydrate-cascader-editor');

    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('Or');
    await expect(editor).toHaveCSS('width', '96px');
    const option = page.getByRole('menuitemcheckbox', { name: 'Origin', exact: true });
    await expect(option).toBeVisible();
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
    expect(await editor.evaluate(element => {
      const node = element as HTMLTextAreaElement;
      return [node.selectionStart, node.selectionEnd];
    })).toEqual([0, 1]);

    await editor.press('ArrowDown');
    await option.click();

    const events = JSON.parse(await page.locator('#probe-events').textContent() ?? '[]') as unknown[][];
    expect(events.filter(([name]) => typeof name === 'string' && name.startsWith('selector-')))
      .toEqual([
        ['selector-keydown', 'ArrowDown', true],
        ['selector-keyup', 'ArrowDown', true],
        ['selector-mousedown', true]
      ]);
    await expect(editor).toBeFocused();
    await expect(editor).toHaveAttribute('aria-expanded', 'false');
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
