import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-picker-panel-producer-reference.json' with { type: 'json' };
import { observePickerPanelProducer } from '../picker-panel-producer-driver';
import { pickerPanelProducerCases, pickerPanelProducerClock } from '../fixtures/picker-panel-producer-cases';
import type { renderPickerPanelProducer } from '../fixtures/picker-panel-producer.server';
import { expect, test } from '../test';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/picker-panel-producer.client.ts' };
const { locale, timeZone, viewport } = reference.reference;
test.use({ locale, timezoneId: timeZone, viewport, reducedMotion: 'reduce' });

for (const profile of pickerPanelProducerCases) {
  test(`matches the published picker panel and footer for ${profile.id}`, async ({ page }) => {
    await page.clock.setFixedTime(pickerPanelProducerClock);
    await page.goto(`${route}?case=${profile.id}`);
    await page.addScriptTag(client);

    const source = reference.cases.find(entry => entry.id === profile.id);
    if (!source) {
      throw new Error('Missing published picker panel case ' + profile.id);
    }
    const expected = source.frames.map((frame, index) => {
      const sameView = frame.step === 'close' || frame.step === 'update' && profile.lifecycle === 'renderer';
      if (!sameView) {
        return frame;
      }

      // React repeats the previous inputs. Svelte reuses the unchanged retained derivations.
      expect(frame.calls).toEqual(source.frames[index - 1].calls);
      return { ...frame, calls: [] };
    });
    expect(await observePickerPanelProducer(page, profile)).toEqual(expected);
  });
}

/** Loads the package SSR entry with an isolated Vite cache. */
async function serverMarkup(id: string) {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('picker-panel-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = fileURLToPath(new URL('../fixtures/picker-panel-producer.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(entry);
    const render: typeof renderPickerPanelProducer = fixture.renderPickerPanelProducer;
    return render(id);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

for (const id of ['date-range-wrap', 'time-wrap']) {
  test(`strictly hydrates ${id} and transfers focus to its produced footer control`, async ({ page }) => {
    await page.clock.setFixedTime(pickerPanelProducerClock);
    const markup = await serverMarkup(id);
    await page.goto(`${route}?case=${id}&hydrate`);
    const root = page.locator('#root');
    await root.evaluate((node, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, markup);
    const editor = root.locator('.ant-picker input').first();
    const footer = page.locator('[data-produced-footer-button]');
    const [originalEditor, originalFooter] = await Promise.all([editor.elementHandle(), footer.elementHandle()]);
    await editor.focus();

    try {
      await page.addScriptTag(client);

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(footer).toBeVisible();
      expect(await editor.evaluate((node, original) => node === original, originalEditor)).toBe(true);
      expect(await footer.evaluate((node, original) => node === original, originalFooter)).toBe(true);

      await footer.click();
      await expect(footer).toBeFocused();
      await expect(page.locator('[data-picker-popup]')).toBeVisible();
    }
    finally {
      await Promise.all([originalEditor.dispose(), originalFooter.dispose()]);
    }
  });
}
