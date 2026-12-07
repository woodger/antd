import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import source from '../../reference/ant-design-spin-content.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeSpinContent } from './spin-content-driver';

const html = '/select-components-hydration.html';
const script = { type: 'module', url: '/spin-content.client.ts' };

/** Checks the authored slots and the focus lifecycle of the native busy container. */
function checkSpin(observed: Awaited<ReturnType<typeof observeSpinContent>>) {
  for (const name of ['standalone', 'empty', 'zero'] as const) {
    expect(observed[name], name).toEqual(source[name]);
  }

  for (const name of ['idle', 'pending', 'revised', 'visible', 'stopped'] as const) {
    const frame = observed.frames[name];
    expect(frame.slots, name).toEqual(source.frames[name].slots);
    expect(frame.draft, name).toEqual(source.frames[name].draft);

    // Spin locks its owned content immediately and parks focus during the visual delay.
    const busy = name === 'pending' || name === 'revised' || name === 'visible';
    expect(frame.state, name).toEqual({
      focus: busy ? 'wrapper' : 'draft',
      rootBusy: null,
      contentBusy: String(busy),
      inert: busy,
      status: name === 'visible' ? 'Loading…' : null
    });
  }
}

test('Spin renders composed slots and retains a draft through delayed loading', async ({ page }) => {
  await page.goto(html);
  await page.addScriptTag(script);

  const observed = await observeSpinContent(page);

  checkSpin(observed);
  await expect(page.getByRole('group', { name: 'Composed draft', exact: true })).toBeVisible();
});

test('Spin hydrates a native draft inside composed children before loading', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-spin-content-'));
  let server: Awaited<ReturnType<typeof createServer>> | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const module = fileURLToPath(new URL('../fixtures/spin-content.server.ts', import.meta.url));
    const { renderSpinContent } = await server.ssrLoadModule(module);
    const { head, body } = renderSpinContent();
    await page.goto(`${html}?hydrate`);
    const root = page.locator('#root');
    await root.evaluate((node, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, { head, body });

    const observed = await observeSpinContent(page, async () => {
      await page.addScriptTag(script);
      await expect(root).toHaveAttribute('data-hydrated', 'true');
    });

    checkSpin(observed);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
