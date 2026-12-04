import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-cascader-producers-reference.json' with { type: 'json' };
import type { renderCascaderProducers } from '../fixtures/cascader-producers.server';
import { expect, test } from '../test';
import { observeCascaderProducer, cascaderProducerModes } from './cascader-producers-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

for (const mode of cascaderProducerModes) {
  test(`matches source option and display renderer results in ${mode} mode`, async ({ page }) => {
    const entry = reference.cases.find(item => item.mode === mode);
    if (!entry) {
      throw new Error('Missing the upstream Cascader producer capture for ' + mode);
    }

    const { mode: _, ...expected } = entry;
    await page.goto(`/select-components-hydration.html?mode=${mode}`);
    await page.addScriptTag({ type: 'module', url: '/cascader-producers.client.ts' });

    expect(await observeCascaderProducer(page, mode)).toEqual(expected);
  });
}

/** Compiles a server fixture against the same built package as the browser app. */
async function serverMarkup() {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-cascader-producers-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/cascader-producers.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderCascaderProducers = fixture.renderCascaderProducers;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('hydrates both producers on the existing editor and open popup', async ({ page }) => {
  const { body, head } = await serverMarkup();
  await page.goto('/select-components-hydration.html?mode=single&hydrate');
  await page.locator('#root').evaluate((target, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, { body, head });
  const input = page.getByRole('combobox', { name: 'Producer destination' });
  const selection = page.locator('[data-produced-selection]');
  const row = page.locator('[data-path-key=solo] [data-produced-row]');
  const previous = await Promise.all([input.elementHandle(), selection.elementHandle(), row.elementHandle()]);
  await input.focus();

  try {
    await page.addScriptTag({ type: 'module', url: '/cascader-producers.client.ts' });

    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await expect(input).toBeFocused();
    await expect(row).toBeVisible();
    for (const [index, loc] of [input, selection, row].entries()) {
      expect(await loc.evaluate((node, before) => node === before, previous[index])).toBe(true);
    }

    await input.fill('Bay');
    await input.press('ArrowDown');
    await input.press('Enter');

    await expect(page.locator('#cascader-producer-events')).toHaveText('[[[0,"bay"],true]]');
    await expect(page.locator('.selected-label')).toHaveText('* North/Bay:true:0');
    await expect(input).toBeFocused();
  }
  finally {
    await Promise.all(previous.map(handle => handle.dispose()));
  }
});
