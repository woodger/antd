import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-breadcrumb-renderer-reference.json' with { type: 'json' };
import type { renderBreadcrumbRenderer } from '../fixtures/breadcrumb-renderer.server';
import { expect, test } from '../test';
import { observeBreadcrumbRenderer } from './breadcrumb-renderer-driver';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/breadcrumb-renderer.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

/** Renders the public package with an isolated Vite cache before strict hydration. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('breadcrumb-renderer-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = new URL('../fixtures/breadcrumb-renderer.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderBreadcrumbRenderer = fixture.renderBreadcrumbRenderer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('matches React item presence, path updates and menu events with a value renderer', async ({ page }) => {
  await page.goto(route);
  await page.addScriptTag(client);

  expect(await observeBreadcrumbRenderer(page)).toEqual(source.frames);
});

test('hydrates native menu triggers and restores focus after replacing passive output', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { head, body }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const trail = root.getByRole('navigation', { name: 'Rendered trail' });
  const home = trail.locator('[data-rendered-home]');
  const passive = trail.getByRole('button', { name: 'Project 0', exact: true });
  const menu = page.getByRole('menu', { name: 'Related pages' });
  const command = menu.getByRole('menuitem', { name: 'Open Details' });
  const originalHome = await home.elementHandle();
  const originals = [originalHome];

  try {
    const originalPassive = await passive.elementHandle();
    originals.push(originalPassive);
    await home.focus();
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(home).toBeFocused();
    expect(await home.evaluate((node, before) => node === before, originalHome)).toBe(true);
    expect(await passive.evaluate((node, before) => node === before, originalPassive)).toBe(true);

    await page.keyboard.press('Tab');
    await expect(passive).toBeFocused();
    await passive.press('Enter');

    await expect(command).toBeFocused();
    await command.press('Escape');

    await expect(menu).toBeHidden();
    await expect(passive).toBeFocused();

    await root.getByRole('button', { name: 'Use empty title' }).dispatchEvent('click');
    const empty = trail.getByRole('button', { name: 'Related pages', exact: true });
    await empty.press('ArrowDown');
    await expect(command).toBeFocused();
    const originalCommand = await command.elementHandle();
    originals.push(originalCommand);

    await root.getByRole('button', { name: 'Use authored trigger' }).dispatchEvent('click');
    await root.getByRole('button', { name: 'Update breadcrumb params' }).dispatchEvent('click');
    const authored = trail.getByRole('link', { name: 'Authored project 42' });

    await expect(command).toHaveAttribute('href', '#/workspace/archived//project/42/:id/details');
    await expect(command).toBeFocused();
    expect(await command.evaluate((node, before) => node === before, originalCommand)).toBe(true);
    await command.press('Escape');

    await expect(menu).toBeHidden();
    await expect(authored).toBeFocused();
    await home.focus();
    await page.keyboard.press('Tab');
    await expect(authored).toBeFocused();
    await expect(root.locator('#breadcrumb-renderer-submissions')).toHaveText('0');
  }
  finally {
    await Promise.all(originals.map(original => original.dispose()));
  }
});
