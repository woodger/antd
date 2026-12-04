import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-overlay-producer-reference.json' with { type: 'json' };
import type { renderOverlayProducer } from '../fixtures/overlay-producer.server';
import { expect, test } from '../test';
import { observeOverlayProducers, overlayProducerProfiles, type OverlayProducerProfile }
  from './overlay-producer-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Selects the published data production and DOM observations for one widget. */
function expectedOverlay(profile: OverlayProducerProfile) {
  const observed = reference.cases.find(entry => entry.profile === profile.id);
  if (!observed) {
    throw new Error('Missing the published overlay measurement for ' + profile.id);
  }

  const { profile: _, ...states } = observed;
  return states;
}

/** Mounts the built package for either a base widget or a consumer. */
async function mountProfile(page: Page, profile: OverlayProducerProfile['id'] | 'avatar' | 'typography') {
  await page.goto(`/select-components-hydration.html?case=${profile}`);
  await page.addScriptTag({ type: 'module', url: '/overlay-producer.client.ts' });
}

for (const profile of overlayProducerProfiles) {
  test(`matches Ant Design producer output and cache for ${profile.id}`, async ({ page }) => {
    await mountProfile(page, profile.id);

    expect(await observeOverlayProducers(page, profile)).toEqual(expectedOverlay(profile));
  });
}

test('Typography forwards computed ellipsis tooltip data before and after opening', async ({ page }) => {
  await mountProfile(page, 'typography');
  const paragraph = page.locator('#renderer-paragraph');
  await paragraph.waitFor();

  expect(await page.evaluate(() => window.overlayProducerCalls)).toContainEqual([0, 'title']);
  await paragraph.click();

  const title = page.locator('.ant-tooltip:popover-open .ant-tooltip-container');
  await expect(title).toHaveText('Initial heading *0');
  await page.getByRole('button', { name: 'Next renderer value' }).dispatchEvent('click');
  await expect(title).toHaveText('Changed heading *0');
});

test('AvatarGroup opens output produced before its child Snippet is mounted', async ({ page }) => {
  await mountProfile(page, 'avatar');
  const trigger = page.locator('.ant-avatar-group-more');
  await trigger.waitFor();

  expect(await page.evaluate(() => window.overlayProducerCalls)).toContainEqual([0, 'content']);
  await expect(page.locator('[data-produced=avatar]')).toHaveCount(0);
  await trigger.click();

  await expect(page.locator('.ant-popover:popover-open [data-produced=avatar]'))
    .toHaveText('Avatar renderer');
});

/** Compiles the SSR fixture against the built package in an isolated Vite cache. */
async function serverMarkup(profile: OverlayProducerProfile) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-overlay-producer-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/overlay-producer.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderOverlayProducer = fixture.renderOverlayProducer;
    const { body, head } = render(profile);
    return { body, head };
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true });
  }
}

test('hydrates a renderer result and retains the trigger and nested field through the cache', async ({ page }) => {
  const profile = overlayProducerProfiles[2];
  const markup = await serverMarkup(profile);
  await page.goto(`/select-components-hydration.html?case=${profile.id}&hydrate`);
  await page.evaluate(({ body, head }) => {
    const target = document.getElementById('root');
    if (!target) throw new Error('Missing the producer hydration host');
    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);
  const trigger = page.getByRole('button', { name: 'Open renderer panel' });
  const field = page.getByLabel('Renderer draft');
  const original = await trigger.elementHandle();
  const serverField = await field.elementHandle();
  await trigger.focus();

  try {
    await page.addScriptTag({ type: 'module', url: '/overlay-producer.client.ts' });
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await expect(trigger).toBeFocused();
    expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);
    expect(await field.evaluate((node, before) => node === before, serverField)).toBe(true);

    expect(await observeOverlayProducers(page, profile)).toEqual(expectedOverlay(profile));
  }
  finally {
    await original.dispose();
    await serverField.dispose();
  }
});
