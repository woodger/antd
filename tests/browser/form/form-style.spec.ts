import { rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { test, expect } from '../test';
import reference from '../fixtures/ant-design-form-style-reference.json' with { type: 'json' };

/** Samples authored declarations independently of the component's style merging. */
function readStyles(measurements: typeof reference.measurements) {
  const result: Record<string, Record<string, string> | null> = {};
  for (const [slot, { selector, keys }] of Object.entries(measurements)) {
    const node = document.querySelector<HTMLElement>(selector);
    if (!node) {
      result[slot] = null;
      continue;
    }

    result[slot] = Object.fromEntries(keys.map(key => [key, node.style.getPropertyValue(key)])
      .filter(([, value]) => value !== ''));
  }

  return result;
}

test.use({ viewport: reference.reference.viewport, reducedMotion: 'reduce' });

for (const profile of reference.profiles) {
  test(`Form CSS objects match Ant Design in the ${profile} layout`, async ({ page }) => {
    await page.goto(`/?fixture=form-style&profile=${profile}`);
    const editor = page.getByLabel('Edited account', { exact: true });
    const selector = page.getByLabel('Form style phase', { exact: true });
    const metadata = page.getByLabel('Form style metadata', { exact: true });
    const seed = page.getByRole('button', { name: 'Seed form style metadata', exact: true });
    await editor.fill(reference.settings.draft);
    await seed.evaluate((button: HTMLButtonElement) => button.click());
    await editor.evaluate((node: HTMLInputElement, [start, end]) => {
      node.setSelectionRange(start, end);
    }, reference.settings.selection);
    const original = await editor.elementHandle();

    for (const [phase, frame] of reference.frames.entries()) {
      if (phase > 0) await selector.selectOption(String(phase));
      const declarations = {
        ...frame.declarations,
        root: profile === 'rootless' ? null : frame.declarations.root
      };

      await expect.poll(() => page.evaluate(readStyles, reference.measurements))
        .toEqual(declarations);
      await expect(metadata).toHaveText(JSON.stringify(frame.meta));
      await expect(editor).toHaveAccessibleDescription('Missing Caution Details');
      const editorState = await editor.evaluate((node: HTMLInputElement, before) => ({
        value: node.value,
        focused: node.ownerDocument.activeElement === node,
        selection: [node.selectionStart, node.selectionEnd],
        sameNode: node === before
      }), original);
      expect(editorState).toEqual(frame.editor);
    }
    await original?.dispose();
  });
}

test('Form custom hosts preserve CSS text fallbacks and object overrides', async ({ page }) => {
  await page.goto('/?fixture=form-style&profile=mixed');
  const host = page.locator('article[data-form-style-root]');
  const slot = host.locator('.ant-form-item-control-input-content');

  const root = await host.evaluate((node: HTMLElement) => ({
    display: node.style.display,
    color: node.style.color,
    priority: node.style.getPropertyPriority('color'),
    paddingLeft: node.style.paddingLeft,
    width: node.style.width
  }));

  expect(root).toEqual({
    display: 'block', color: 'rgb(11, 22, 33)', priority: 'important',
    paddingLeft: '', width: '300px'
  });
  await expect(slot).toHaveCSS('margin-left', '3px');
  await expect(slot).toHaveCSS('opacity', '0.5');
  await expect(host.locator('.ant-form-item')).toHaveCSS('margin-bottom', '0px');
});

test('Form hydrates CSS objects on the same focused control and field nodes', async ({ page }, info) => {
  const cacheDir = info.outputPath('vite-cache');
  let server: ViteDevServer | undefined;

  try {
    const config = new URL('../vite.config.ts', import.meta.url);
    server = await createServer({
      configFile: fileURLToPath(config),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const entry = new URL('../fixtures/form-style-hydration.server.ts', import.meta.url);
    const { renderFormStyle } = await server.ssrLoadModule(fileURLToPath(entry));
    const { head, body } = renderFormStyle();
    await page.goto('/tree-select-surface-hydration.html');
    const host = page.locator('#root');
    await host.evaluate((target, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      target.innerHTML = body;
    }, { head, body });
    const editor = page.getByLabel('Edited account', { exact: true });
    const form = host.locator('form[data-form-style-root]');
    await editor.focus();
    const originalEditor = await editor.elementHandle();
    const originalForm = await form.elementHandle();
    const initial = await page.evaluate(readStyles, reference.measurements);
    expect(initial.root).toEqual(reference.frames[0].declarations.root);
    expect(initial.label).toEqual(reference.frames[0].declarations.label);
    expect(initial.listItem).toEqual(reference.frames[0].declarations.listItem);

    await page.addScriptTag({ type: 'module', url: '/form-style-hydration.client.ts' });
    await expect(host).toHaveAttribute('data-hydrated', 'true');

    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue(reference.settings.initial);
    expect(await editor.evaluate((node, before) => node === before, originalEditor)).toBe(true);
    expect(await form.evaluate((node, before) => node === before, originalForm)).toBe(true);
    expect(await page.evaluate(readStyles, reference.measurements)).toEqual(initial);
    await editor.fill(reference.settings.draft);
    await page.getByRole('button', { name: 'Seed form style metadata', exact: true })
      .evaluate((button: HTMLButtonElement) => button.click());
    await page.getByLabel('Form style phase', { exact: true }).selectOption('1');

    await expect.poll(() => page.evaluate(readStyles, reference.measurements))
      .toEqual(reference.frames[1].declarations);
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue(reference.settings.draft);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
