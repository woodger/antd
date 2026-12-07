import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-upload-list-content-reference.json' with { type: 'json' };
import type { renderUploadListContent } from '../fixtures/upload-list-content.server';
import { expect, test } from '../test';
import {
  observeUploadListContent, uploadListContentProfiles, type UploadListContentProfile
} from './upload-list-content-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Selects the independently captured observations for this list type. */
function expectedContent(profile: UploadListContentProfile) {
  const capture = reference.cases.find(entry => entry.profile === profile.id);
  if (!capture) {
    throw new Error('Missing the published measurement for ' + profile.id);
  }
  const { frames, sameControls, retainedFocus, events } = capture;
  return { frames, sameControls, retainedFocus, events };
}

for (const profile of uploadListContentProfiles) {
  test(`Upload renders composed and file-based list content for ${profile.id}`, async ({ page }) => {
    await page.goto(`/upload-list-content.html?case=${profile.id}`);

    expect(await observeUploadListContent(page, profile)).toEqual(expectedContent(profile));
  });
}

/** Compiles the installed package in server mode and isolates Vite's temporary cache. */
async function serverMarkup(profile: UploadListContentProfile) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-upload-list-content-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/upload-list-content.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderUploadListContent = fixture.renderUploadListContent;
    const { body, head } = render(profile);
    return { body, head };
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true });
  }
}

test('UploadDragger hydrates the authored slot nodes and the focused download control', async ({ page }) => {
  const profile = uploadListContentProfiles[3];
  const markup = await serverMarkup(profile);
  await page.goto(`/select-components-hydration.html?case=${profile.id}&hydrate`);
  await page.evaluate(({ body, head }) => {
    const target = document.getElementById('root');
    if (!target) {
      throw new Error('Missing the UploadDragger hydration host');
    }
    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);

  const row = page.locator('.ant-upload-list-item').first();
  const control = row.getByLabel('Download file', { exact: true });
  const parts = row.locator('[data-upload-list-part]');
  await expect(parts).toHaveCount(4);
  const originals = await parts.elementHandles();
  const originalControl = await control.elementHandle();
  await control.focus();
  try {
    await page.addScriptTag({ type: 'module', url: '/upload-list-content.client.ts' });
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await expect(control).toBeFocused();
    expect(await control.evaluate((node, original) => node === original, originalControl)).toBe(true);
    expect(await parts.evaluateAll((nodes, prior) => nodes.every((node, index) => node === prior[index]),
      originals)).toBe(true);

    expect(await observeUploadListContent(page, profile)).toEqual(expectedContent(profile));
  }
  finally {
    await Promise.all([...originals, originalControl].map(node => node.dispose()));
  }
});
