import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import boundaries from '../fixtures/ant-design-input-style-boundaries-reference.json' with { type: 'json' };
import reference from '../fixtures/ant-design-input-style-reference.json' with { type: 'json' };
import caret from '../fixtures/ant-design-textarea-initial-caret-reference.json' with { type: 'json' };

/** Measures the authored declarations and tracks which physical nodes survive a style change. */
function readFields({ profile, properties, remember }: {
  profile: string;
  properties: string[];
  remember: boolean;
}) {
  const form = document.getElementById('probe-form');
  if (!(form instanceof HTMLFormElement)) throw new Error('Missing field style fixture');
  const selectors: Record<string, string> = profile === 'otp'
    ? { root: '.probe-root', input: '.probe-input', separator: '.probe-separator' }
    : {
      root: '.probe-root', input: 'input,textarea', prefix: '.probe-prefix',
      suffix: '.probe-suffix', clear: '.probe-clear', count: '.probe-count',
      button: '.probe-button', icon: '.probe-button-icon'
    };
  const nodes: Record<string, HTMLElement> = {};
  for (const [slot, selector] of Object.entries(selectors)) {
    const node = form.querySelector(selector);
    if (node instanceof HTMLElement) nodes[slot] = node;
  }
  const browser = window as Window & { inputStyleNodes?: Record<string, HTMLElement> };
  if (remember) browser.inputStyleNodes = nodes;
  const editor = nodes.input;
  if (!(editor instanceof HTMLInputElement || editor instanceof HTMLTextAreaElement)) {
    throw new Error('Missing native editor');
  }

  const declarations = Object.fromEntries(Object.entries(nodes).map(([slot, node]) => [
    slot,
    Object.fromEntries(properties.map(key => [key, node.style.getPropertyValue(key)])
      .filter(([, value]) => value !== ''))
  ]));
  const data = new FormData(form);

  return {
    declarations,
    sameNodes: Object.keys(nodes).every(key => nodes[key] === browser.inputStyleNodes?.[key]),
    editor: {
      value: editor.value,
      focused: document.activeElement === editor,
      selection: [editor.selectionStart, editor.selectionEnd]
    },
    formValues: [...data]
  };
}

test.use({ viewport: reference.reference.viewport });

for (const profile of ['textarea', 'textarea-affixed'] as const) {
  test(`TextArea keeps the initial caret when tabbing into ${profile}`, async ({ page }) => {
    await page.goto(`/?fixture=input-style&profile=${profile}`);
    const editor = page.getByLabel('Editor', { exact: true });
    const selector = page.getByLabel('Style phase', { exact: true });
    const readEditor = () => editor.evaluate((node: HTMLTextAreaElement) => ({
      value: node.value,
      focused: node === node.ownerDocument.activeElement,
      selection: [node.selectionStart, node.selectionEnd]
    }));
    const expected = caret.react[profile];
    await expect.poll(readEditor).toEqual(expected.initial);

    await selector.focus();
    await page.keyboard.press('Tab');

    await expect.poll(readEditor).toEqual(expected.afterTab);
    await page.keyboard.insertText(caret.settings.textInsertedAfterTab);

    await expect.poll(readEditor).toEqual(expected.edited);
  });
}

for (const { profile, snapshots } of reference.cases) {
  test(`Input CSS objects match Ant Design for ${profile}`, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'input-style', profile });
    await page.goto(`/?${query}`);
    const selector = page.getByLabel('Style phase', { exact: true });
    const editor = page.getByLabel('Editor', { exact: true });
    await expect(selector).toHaveValue('0');
    if (profile !== 'otp') {
      await editor.evaluate((node: HTMLInputElement | HTMLTextAreaElement) => {
        node.setSelectionRange(0, 0);
      });
    }

    for (const [phase, snapshot] of snapshots.entries()) {
      if (phase === 1 && profile !== 'otp') {
        await editor.fill('kept draft');
        await editor.evaluate((node: HTMLInputElement | HTMLTextAreaElement) => {
          node.setSelectionRange(1, 4);
        });
      }
      if (phase > 0) await selector.selectOption(String(phase));

      const options = { profile, properties: reference.properties, remember: phase === 0 };
      await expect.poll(() => page.evaluate(readFields, options)).toEqual(snapshot);
    }
  });
}

test('Input retains authored longhand when a padding shorthand changes', async ({ page }) => {
  await page.goto('/?fixture=input-style&profile=shorthand');
  const options = { profile: 'shorthand', properties: ['padding-left'], remember: true };
  const editor = page.getByLabel('Editor', { exact: true });
  await expect(editor).toHaveCSS('padding-left', boundaries.react[0].paddingLeft);
  await page.evaluate(readFields, options);

  await page.getByLabel('Style phase', { exact: true }).selectOption('1');

  await expect(editor).toHaveCSS('padding-top', boundaries.settings.inputStyle[1].padding);
  const { declarations, sameNodes } = await page.evaluate(readFields, { ...options, remember: false });
  expect(sameNodes).toBe(true);
  expect(declarations.input['padding-left']).toBe(boundaries.react[2].paddingLeft);
});

test('InputPassword keeps CSS text fallbacks and priorities with object styles', async ({ page }) => {
  await page.goto('/?fixture=input-style&profile=mixed-password');
  const root = page.locator('.probe-root');
  const editor = page.getByLabel('Mixed editor', { exact: true });

  const style = await root.evaluate(node => ({
    display: node.style.display,
    color: node.style.color,
    colorPriority: node.style.getPropertyPriority('color'),
    width: node.style.width,
    outlineWidth: node.style.outlineWidth,
    customProperty: node.style.getPropertyValue('--field-fallback')
  }));

  expect(style).toEqual({
    display: 'inline-block', color: 'rgb(11, 22, 33)', colorPriority: 'important',
    width: '200px', outlineWidth: '', customProperty: ''
  });
  await expect(editor).toHaveCSS('padding-left', '9px');
  await expect(editor).toHaveCSS('opacity', '0');
});

test('TextArea restores authored object styles after autoSize', async ({ page }) => {
  await page.goto('/?fixture=input-style&profile=sizing');
  const editor = page.getByLabel('Sizing editor', { exact: true });
  const toggle = page.getByRole('button', { name: 'Toggle autoSize', exact: true });
  await expect(editor).toHaveCSS('height', '72px');

  await toggle.click();

  await expect(editor).toHaveCSS('resize', 'none');
  await editor.fill('sizing draft');
  await toggle.click();

  await expect(editor).toHaveCSS('height', '72px');
  await expect(editor).toHaveCSS('resize', 'vertical');
  await expect(editor).toHaveValue('sizing draft');
});

test('Input CSS objects hydrate with their declarations and preserve the field', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-input-style-'));
  let server: ViteDevServer | undefined;

  try {
    const config = new URL('../vite.config.ts', import.meta.url);
    server = await createServer({
      configFile: fileURLToPath(config),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const entry = new URL('../fixtures/input-style-hydration.server.ts', import.meta.url);
    const { renderInputStyle } = await server.ssrLoadModule(fileURLToPath(entry));

    for (const profile of ['input', 'textarea', 'textarea-affixed', 'search'] as const) {
      const sample = reference.cases.find(entry => entry.profile === profile);
      if (!sample) throw new Error('Missing CSS object reference');
      const { head, body } = renderInputStyle(profile);
      const query = new URLSearchParams({ profile });
      await page.goto(`/select-components-hydration.html?${query}`);
      await page.evaluate(({ head, body }) => {
        const root = document.getElementById('root');
        if (!root) throw new Error('Missing hydration target');
        document.head.insertAdjacentHTML('beforeend', head);
        root.innerHTML = body;
      }, { head, body });
      const options = { profile, properties: reference.properties, remember: true };
      const ssr = await page.evaluate(readFields, options);
      expect(ssr.declarations).toEqual(sample.snapshots[0].declarations);

      await page.addScriptTag({ type: 'module', url: '/input-style-hydration.client.ts' });
      await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');

      const hydrated = await page.evaluate(readFields, { ...options, remember: false });
      expect(hydrated.sameNodes).toBe(true);
      expect(hydrated.editor.value).toBe(ssr.editor.value);
      expect(hydrated.declarations).toEqual(ssr.declarations);
      if (profile === 'textarea' || profile === 'textarea-affixed') {
        expect(hydrated.editor).toEqual(caret.react[profile].initial);
      }

      const editor = page.getByLabel('Editor', { exact: true });
      await editor.fill('kept draft');
      await editor.evaluate((node: HTMLInputElement | HTMLTextAreaElement) => {
        node.setSelectionRange(1, 4);
      });
      await page.getByLabel('Style phase', { exact: true }).selectOption('1');

      await expect.poll(() => page.evaluate(readFields, { ...options, remember: false }))
        .toEqual(sample.snapshots[1]);
    }
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
