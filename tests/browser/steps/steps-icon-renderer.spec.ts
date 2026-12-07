import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-steps-icon-renderer-reference.json' with { type: 'json' };
import type { renderStepsIconRenderer } from '../fixtures/steps-icon-renderer.server';
import { expect, test } from '../test';
import { observeStepsIconRenderer } from './steps-icon-renderer-driver';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/steps-icon-renderer.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

/** Renders the installed package with an isolated Vite cache before strict hydration. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('steps-icon-renderer-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = new URL('../fixtures/steps-icon-renderer.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderStepsIconRenderer = fixture.renderStepsIconRenderer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('matches React icon data, composition and output across collapsed steps', async ({ page }) => {
  await page.goto(route);
  await page.addScriptTag(client);

  expect(await observeStepsIconRenderer(page)).toEqual(source.frames);
});

test('hydrates authored icon nodes and keeps focus through contextual updates', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { head, body }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const selected = root.getByRole('button', { name: 'Stage 3', exact: true });
  const currentIcon = selected.locator('xpath=ancestor::li').locator('[data-built-icon]');
  const originalIcon = await currentIcon.elementHandle();
  const originalStep = await selected.elementHandle();
  const refs = root.locator('[data-icon-refs]');

  try {
    await expect(refs).toHaveText('[]');
    await selected.focus();
    await page.addScriptTag(client);
    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await root.getByRole('button', { name: 'Read icon ref' }).dispatchEvent('click');

    await expect(refs).toHaveText('["attach"]');
    await expect(selected).toBeFocused();
    expect(await currentIcon.evaluate((node, prior) => node === prior, originalIcon)).toBe(true);

    await root.getByRole('button', { name: 'Change icon prefix' }).dispatchEvent('click');
    await root.getByRole('button', { name: 'Read icon ref' }).dispatchEvent('click');

    await expect(currentIcon).toHaveCSS('outline-offset', '8px');
    await expect(currentIcon).toHaveClass(/review-steps-item-icon/);
    await expect(refs).toHaveText('["attach"]');
    expect(await currentIcon.evaluate((node, prior) => node === prior, originalIcon)).toBe(true);
    expect(await selected.evaluate((node, prior) => node === prior, originalStep)).toBe(true);
    await expect(selected).toBeFocused();

    const last = root.getByRole('button', { name: 'Stage 7', exact: true });
    await last.press('Enter');
    await root.getByRole('button', { name: 'Read icon ref' }).dispatchEvent('click');

    await expect(last).toHaveAttribute('aria-current', 'step');
    await expect(last).toBeFocused();
    await expect(refs).toHaveText('["attach","detach"]');
    await expect(root.locator('[data-icon-events]')).toHaveText(
      JSON.stringify([['item', 7, false], ['change', 17]])
    );
  }
  finally {
    await Promise.all([originalIcon.dispose(), originalStep.dispose()]);
  }
});
