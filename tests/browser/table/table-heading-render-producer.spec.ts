import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-table-heading-render-producer-reference.json' with { type: 'json' };
import type { renderHeadingProducer } from '../fixtures/table-heading-render-producer.server';
import { observeHeadingProducer } from '../table-heading-render-producer-driver';
import { expect, test } from '../test';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/table-heading-render-producer.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

test('matches the computed Table titles, icons, and filter actions in Ant Design React', async ({ page }) => {
  await page.goto(route);
  await page.addScriptTag(client);

  expect(await observeHeadingProducer(page)).toEqual(source.frames);
});

/** Compiles the fixture with the built package and removes its private Vite cache. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('table-heading-render-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = new URL('../fixtures/table-heading-render-producer.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderHeadingProducer = fixture.renderHeadingProducer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('preserves the title editor and sort focus across hydration and content changes', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const header = root.locator('#producer-score-heading');
  const sort = header.getByRole('button', { name: /^Score/ });
  const draft = header.getByRole('textbox', { name: 'Heading draft' });
  const [originalSort, originalDraft] = await Promise.all([sort.elementHandle(), draft.elementHandle()]);

  try {
    await sort.focus();
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(sort).toBeFocused();
    expect(await draft.evaluate((node, before) => node === before, originalDraft)).toBe(true);

    await draft.click();
    await draft.fill('Retained heading draft');
    await expect(header).not.toHaveAttribute('aria-sort');
    await sort.press('Space');

    await expect(header).toHaveAttribute('aria-sort', 'ascending');
    await expect(sort).toBeFocused();
    await expect(draft).toHaveValue('Retained heading draft');
    expect(await draft.evaluate((node, before) => node === before, originalDraft)).toBe(true);

    await sort.press('Enter');

    await expect(header).toHaveAttribute('aria-sort', 'descending');
    await expect(header).toHaveAttribute('title', 'Score descend/-');
    await expect(draft).toHaveCount(0);
    await expect(sort).toHaveAccessibleName('Score descend/-');
    await expect(sort).toBeFocused();
    expect(await sort.evaluate((node, before) => node === before, originalSort)).toBe(true);
  }
  finally {
    await Promise.all([originalSort.dispose(), originalDraft.dispose()]);
  }
});
