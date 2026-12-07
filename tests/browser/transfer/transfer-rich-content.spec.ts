import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-transfer-rich-content-reference.json'
  with { type: 'json' };
import type { renderTransferRichContent } from '../fixtures/transfer-rich-content.server';
import { expect, test } from '../test';
import {
  observeTransferRichContent, transferRichContentProfiles, type TransferRichContentProfile
} from './transfer-rich-content-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

for (const profile of transferRichContentProfiles) {
  const capture = reference.cases.find(entry => entry.profile === profile.id);
  if (!capture) {
    throw new Error(`Missing the published Transfer measurement for ${profile.id}`);
  }

  test(`Transfer renders composed headers and actions for ${profile.id}`, async ({ page }) => {
    await page.goto(`/transfer-rich-content.html?case=${profile.id}`);

    const comparison = await observeTransferRichContent(page);
    expect(comparison).toEqual({ sameEditor: capture.sameEditor, frames: capture.frames });
  });
}

/** Renders with Vite's server compiler against the same freshly built package. */
async function serverMarkup(profile: TransferRichContentProfile) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-transfer-rich-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/transfer-rich-content.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderTransferRichContent = fixture.renderTransferRichContent;
    return render(profile);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true });
  }
}

test('Transfer hydrates nested content and keeps its authored nodes and controls', async ({ page }) => {
  const profile = transferRichContentProfiles.find(entry => entry.id === 'locale-titles-one-way');
  const capture = reference.cases.find(entry => entry.profile === profile?.id);
  if (!profile || !capture) {
    throw new Error('Missing the one-way Transfer profile');
  }

  const markup = await serverMarkup(profile);
  await page.goto(`/select-components-hydration.html?case=${profile.id}&hydrate`);
  await page.evaluate(({ body, head }) => {
    const target = document.getElementById('root');
    if (!target) {
      throw new Error('Missing the server-rendered Transfer host');
    }

    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);

  const search = page.locator('.ant-transfer-list-search input').first();
  const authored = page.locator(
    '[data-transfer-content-part="source-title"], [data-transfer-content-part="extra"]'
  );
  await expect(authored).toHaveCount(2);
  const originals = await authored.elementHandles();
  await search.focus();
  try {
    await page.addScriptTag({ type: 'module', url: '/transfer-rich-content.client.ts' });
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await expect(search).toBeFocused();
    await expect(authored).toHaveCount(2);
    expect(await authored.evaluateAll((nodes, prior) => nodes.every((node, index) => node === prior[index]),
      originals)).toBe(true);

    await search.blur();
    const comparison = await observeTransferRichContent(page);
    expect(comparison).toEqual({ sameEditor: capture.sameEditor, frames: capture.frames });
  }
  finally {
    for (const original of originals) {
      await original.dispose();
    }
  }
});
