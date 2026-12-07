import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-tabs-bar-producer-reference.json' with { type: 'json' };
import type { renderTabsBarProducer } from '../fixtures/tabs-bar-producer.server';
import { expect, test } from '../test';
import { observeTabsBarProducer } from './tabs-bar-producer-driver';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/tabs-bar-producer.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

/** Renders the fixture against the built package using a private Vite cache. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('tabs-bar-producer-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = new URL('../fixtures/tabs-bar-producer.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderTabsBarProducer = fixture.renderTabsBarProducer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('hydrates the produced bar and matches overrides and More selection in React', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?hydrate`);
  const container = page.locator('#root');
  await container.evaluate((root, { head, body }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    root.innerHTML = body;
  }, markup);
  const editor = container.getByRole('textbox', { name: 'Header draft' });
  const nav = container.locator('.computed-default-bar');
  const [originalEditor, originalNav] = await Promise.all([editor.elementHandle(), nav.elementHandle()]);

  try {
    await editor.fill('Typed before hydration');
    await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 8));
    await page.addScriptTag(client);

    await expect(container).toHaveAttribute('data-hydrated', 'true');
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('Typed before hydration');
    expect(await editor.evaluate((input, before) => input === before, originalEditor)).toBe(true);
    expect(await nav.evaluate((node, before) => node === before, originalNav)).toBe(true);
    expect(await editor.evaluate((input: HTMLInputElement) => [
      input.selectionStart, input.selectionEnd
    ])).toEqual([2, 8]);
    expect(await observeTabsBarProducer(page)).toEqual(source.frames);
  }
  finally {
    await Promise.all([originalEditor.dispose(), originalNav.dispose()]);
  }
});

test('keeps the wrapped editor and native keyboard selection through bar updates', async ({ page }) => {
  await page.goto(route);
  await page.addScriptTag(client);
  const root = page.locator('#tabs-bar-producer-fixture');
  const editor = root.getByRole('textbox', { name: 'Header draft' });
  const original = await editor.elementHandle();

  try {
    await editor.fill('Keyboard draft');
    await root.getByRole('button', { name: 'Update bar', exact: true }).dispatchEvent('click');

    await expect(root.locator('.computed-default-bar')).toHaveCSS('padding-top', '11px');
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('Keyboard draft');
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);

    const first = root.getByRole('tab', { name: 'Tab 1', exact: true });
    const second = root.getByRole('tab', { name: 'Tab 2', exact: true });
    await first.press('ArrowRight');

    await expect(second).toBeFocused();
    await expect(root.getByRole('textbox', { name: 'Panel one draft' })).toBeVisible();
    await expect(root.locator('[data-bar-events]')).toHaveText('[]');

    await second.press('Enter');

    const panelId = await second.getAttribute('aria-controls');
    expect(panelId).toBeTruthy();
    await expect(root.getByRole('tabpanel')).toHaveAttribute('id', panelId ?? '');
    await expect(root.locator('[data-bar-events]'))
      .toHaveText(JSON.stringify([['bar', '2'], ['click', '2'], ['change', '2']]));
  }
  finally {
    await original.dispose();
  }
});
