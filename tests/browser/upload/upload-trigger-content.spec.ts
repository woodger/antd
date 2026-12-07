import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-upload-trigger-content-reference.json' with { type: 'json' };
import type { renderUploadTriggerContent } from '../fixtures/upload-trigger-content.server';
import { expect, test } from '../test';
import {
  observeUploadTriggerContent, uploadTriggerContentProfiles, type UploadTriggerContentProfile
} from './upload-trigger-content-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Selects the published behavior for this trigger layout. */
function expectedContent(profile: UploadTriggerContentProfile) {
  const capture = reference.cases.find(entry => entry.profile === profile.id);
  if (!capture) {
    throw new Error('Missing the published Upload trigger measurement for ' + profile.id);
  }

  const { frames, sameInput, sameActivator, draft } = capture;
  return { frames, sameInput, sameActivator, draft };
}

for (const profile of uploadTriggerContentProfiles) {
  test(`Upload matches React trigger content and activation for ${profile.id}`, async ({ page }) => {
    await page.goto(`/upload-trigger-content.html?case=${profile.id}`);

    expect(await observeUploadTriggerContent(page, profile)).toEqual(expectedContent(profile));
  });
}

test('Empty UploadDragger opens the native chooser with Space and publishes one manual file',
  async ({ page }) => {
    await page.goto('/upload-trigger-content.html?case=dragger&phase=absent');
    const picker = page.locator('input[type=file]');
    const activator = page.locator('#upload-trigger-content span[role=button]');
    await expect(picker).not.toHaveAttribute('id');
    await expect(activator.locator('.files-drag-container')).toHaveCSS('display', 'table-cell');

    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      activator.press('Space')
    ]);
    await chooser.setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('notes') });

    await expect(page.getByLabel('Picked filenames')).toHaveText('["notes.txt"]');
    await expect(picker).toHaveCount(1);
    await expect(picker).not.toHaveAttribute('id');
  });

test('A select trigger revealed by display opens the chooser without a label association', async ({ page }) => {
  await page.goto('/upload-trigger-content.html?case=card&phase=zero-displayed');
  const picker = page.locator('input[type=file]');
  const activator = page.getByRole('button', { name: '0', exact: true });
  await expect(picker).not.toHaveAttribute('id');

  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    activator.click()
  ]);
  await chooser.setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('notes') });

  await expect(page.getByLabel('Picked filenames')).toHaveText('["notes.txt"]');
  await expect(picker).toHaveCount(1);
});

/** Compiles the public package with Vite's server renderer in an isolated cache. */
async function serverMarkup(profile: UploadTriggerContentProfile) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-upload-trigger-content-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/upload-trigger-content.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderUploadTriggerContent = fixture.renderUploadTriggerContent;
    const { body, head } = render(profile);
    return { body, head };
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true });
  }
}

test('Upload hydrates the composed trigger in place with its focus and label association', async ({ page }) => {
  const profile = uploadTriggerContentProfiles[1];
  const markup = await serverMarkup(profile);
  await page.goto(`/select-components-hydration.html?case=${profile.id}&hydrate`);
  await page.evaluate(({ body, head }) => {
    const target = document.getElementById('root');
    if (!target) {
      throw new Error('Missing the Upload trigger hydration host');
    }

    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);
  const activator = page.locator('#upload-trigger-content span[role=button]');
  const nodes = activator.locator('input[type=file], [data-upload-trigger-part]');
  await expect(nodes).toHaveCount(2);
  const originals = await nodes.elementHandles();
  const originalActivator = await activator.elementHandle();
  await activator.focus();

  try {
    await page.addScriptTag({ type: 'module', url: '/upload-trigger-content.client.ts' });
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await expect(activator).toBeFocused();
    expect(await activator.evaluate((node, old) => node === old, originalActivator)).toBe(true);
    expect(await nodes.evaluateAll((nodes, prior) => nodes.every((node, index) => node === prior[index]),
      originals)).toBe(true);

    expect(await observeUploadTriggerContent(page, profile)).toEqual(expectedContent(profile));
  }
  finally {
    await Promise.all([...originals, originalActivator].map(node => node.dispose()));
  }
});
