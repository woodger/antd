import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-button-style-reference.json' with { type: 'json' };
import boundaries from '../fixtures/ant-design-input-style-boundaries-reference.json'
  with { type: 'json' };

/** Reads the DOM styles and remembers the actual roots and semantic slot nodes. */
function readButtons({ properties, ids, remember }: {
  properties: typeof reference.properties;
  ids: string[];
  remember: boolean;
}) {
  const browser = window as Window & { styleButtons?: (Element | null)[] };
  const nodes: (Element | null)[] = [];
  const declarations = Object.fromEntries(ids.map(id => {
    const root = document.getElementById(id);
    if (!root) {
      throw new Error(`Missing styled button ${id}`);
    }

    const slots = {
      root, icon: root.querySelector('.probe-icon'), content: root.querySelector('.probe-content')
    };
    nodes.push(...Object.values(slots));
    const styles: Record<string, Record<string, string>> = {};
    for (const [slot, keys] of Object.entries(properties)) {
      const node = slots[slot as keyof typeof slots];
      if (node instanceof HTMLElement) {
        styles[slot] = Object.fromEntries(keys.map(key => [key, node.style.getPropertyValue(key)])
          .filter(([, value]) => value !== ''));
      }
    }

    return [id, { tag: root.localName, styles }];
  }));
  if (remember) {
    browser.styleButtons = nodes;
  }

  return {
    declarations,
    sameNodes: nodes.every((node, index) => node === browser.styleButtons?.[index]),
    focused: document.activeElement?.id
  };
}

const options = { properties: reference.properties, ids: Object.keys(reference.tags) };

/** Expands the identical React slot checks across the captured types of action. */
function expectedFrame(phase: number, focused = 'native') {
  const declarations = Object.fromEntries(Object.entries(reference.tags).map(([id, tag]) => [
    id,
    { tag, styles: id === 'replaced' ? { root: {} } : reference.frames[phase] }
  ]));

  return { declarations, sameNodes: true, focused };
}

test.use({ reducedMotion: 'reduce', viewport: reference.reference.viewport });

test('Button CSS objects match Ant Design on native, link and loading slots', async ({ page }) => {
  await page.goto('/?fixture=button-style');
  const phase = page.getByLabel('Style phase', { exact: true });
  const action = page.locator('#native');
  await action.focus();
  await expect.poll(() => page.evaluate(readButtons, { ...options, remember: true }))
    .toEqual(expectedFrame(0));

  for (const next of [1, 2]) {
    await phase.selectOption(String(next));

    await expect.poll(() => page.evaluate(readButtons, { ...options, remember: false }))
      .toEqual(expectedFrame(next));
  }
  await page.keyboard.press('Enter');

  await expect(page.getByLabel('Activated control')).toHaveText('button');
  await expect(action).toBeFocused();
});

for (const format of ['object', 'text']) {
  test(`Search clears inherited Button ${format} styles on update`, async ({ page }) => {
    await page.goto(`/?fixture=button-style&format=${format}`);
    const search = page.getByRole('button', { name: 'Find', exact: true });
    const field = page.getByLabel('Search field', { exact: true });
    const initial = boundaries.react[0].searchButtonColor;
    const cleared = boundaries.react[1].searchButtonColor;
    const readColor = () => search.evaluate((node: HTMLButtonElement) => node.style.color);
    await expect.poll(readColor).toBe(initial);
    const button = await search.elementHandle();
    if (!button) throw new Error('Missing Search button');
    await field.fill('retained draft');

    await page.getByLabel('Style phase', { exact: true }).selectOption('1');

    await expect.poll(readColor).toBe(cleared);
    await expect(search).toHaveCSS('border-radius', '6px');
    expect(await search.evaluate((node, before) => node === before, button)).toBe(true);
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('retained draft');
  });
}

test('Button CSS text keeps fallbacks and priorities with object styles', async ({ page }) => {
  await page.goto('/?fixture=button-style');
  const root = page.locator('#mixed');
  const icon = root.locator('.probe-icon');
  const inline = await root.evaluate(node => ({
    display: node.style.display,
    color: node.style.color,
    priority: node.style.getPropertyPriority('color'),
    height: node.style.height,
    width: node.style.width
  }));

  expect(inline).toEqual({
    display: 'inline-flex', color: 'rgb(11, 22, 33)', priority: 'important',
    height: '36px', width: '85px'
  });
  expect(await icon.evaluate(node => node.style.opacity)).toBe('');
});

test('Button CSS objects hydrate the same native and semantic nodes', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-button-style-'));
  let server: ViteDevServer | undefined;

  try {
    const config = new URL('../vite.config.ts', import.meta.url);
    server = await createServer({
      configFile: fileURLToPath(config),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const entry = new URL('../fixtures/button-style-hydration.server.ts', import.meta.url);
    const { renderButtonStyle } = await server.ssrLoadModule(fileURLToPath(entry));
    const { body, head } = renderButtonStyle();
    await page.goto('/select-components-hydration.html');
    const root = page.locator('#root');
    await root.evaluate((node, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, { body, head });
    const link = page.locator('#link');
    await link.focus();
    const ssr = await page.evaluate(readButtons, { ...options, remember: true });
    expect(ssr).toEqual(expectedFrame(0, 'link'));

    await page.addScriptTag({ type: 'module', url: '/button-style-hydration.client.ts' });
    await expect(root).toHaveAttribute('data-hydrated', 'true');

    const hydrated = await page.evaluate(readButtons, { ...options, remember: false });
    expect(hydrated).toEqual(ssr);
    await page.getByLabel('Style phase', { exact: true }).selectOption('1');

    await expect.poll(() => page.evaluate(readButtons, { ...options, remember: false }))
      .toEqual(expectedFrame(1, 'link'));
    await page.keyboard.press('Enter');

    await expect(page.getByLabel('Activated control')).toHaveText('a');
    await expect(page).toHaveURL(/#destination$/);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
