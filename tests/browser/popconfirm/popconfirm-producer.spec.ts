import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-popconfirm-producer-reference.json'
  with { type: 'json' };
import type { renderConfirmationProducer } from '../fixtures/popconfirm-producer.server';
import { expect, test } from '../test';
import {
  confirmationProducerProfiles, observeConfirmationProducers, type ConfirmationProducerProfile
} from './popconfirm-producer-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

/** Selects the section, callback, and visibility observations for one profile. */
function expectedConfirmation(profile: ConfirmationProducerProfile) {
  const sample = reference.cases.find(entry => entry.profile === profile.id);
  if (!sample) {
    throw new Error('Missing the published Popconfirm observation for ' + profile.id);
  }

  const { profile: _, ...observations } = sample;
  return observations;
}

/** Loads the fixture from the built package with the requested portal mode. */
async function mountProfile(page: Page, profile: ConfirmationProducerProfile, shared = false) {
  const path = `/select-components-hydration.html?case=${profile.id}`;
  await page.goto(path + (shared ? '&shared' : ''));
  await page.addScriptTag({ type: 'module', url: '/popconfirm-producer.client.ts' });
}

for (const profile of confirmationProducerProfiles) {
  test(`Popconfirm matches the published producer lifetime for ${profile.id}`, async ({ page }) => {
    await mountProfile(page, profile);

    expect(await observeConfirmationProducers(page, profile)).toEqual(expectedConfirmation(profile));
  });
}

test('shares the mounted producer panel and updates name and description with the sections', async ({ page }) => {
  await mountProfile(page, confirmationProducerProfiles[0], true);
  const trigger = page.getByRole('button', { name: 'Remove entry' });
  await trigger.waitFor();
  expect(await page.evaluate(() => window.confirmationProducerCalls)).toEqual([]);
  await trigger.click();

  const panel = page.locator('[data-ant-tooltip-unique]').filter({ has: page.locator('.ant-popconfirm-title') });
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAccessibleName('Initial heading !0');
  await expect(panel).toHaveAccessibleDescription('Initial details +0 Confirmation draft');

  const surface = page.locator('[data-ant-tooltip-unique]');
  const advance = page.getByRole('button', { name: 'Advance confirmation data' });
  await trigger.focus();
  for (let phase = 1; phase <= 5; phase++) {
    await advance.dispatchEvent('click');
    await expect(page.locator(`[data-confirmation-phase="${phase}"]`)).toBeAttached();
  }

  await expect(surface).toBeVisible();
  await expect(surface).not.toHaveAttribute('aria-labelledby');
  await expect(surface).not.toHaveAttribute('aria-describedby');
  await expect(surface.getByRole('button', { name: 'Confirm removal' })).toBeEnabled();
});

/** Compiles SSR against the packed surface using a separate Vite cache. */
async function serverMarkup(profile: ConfirmationProducerProfile) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-popconfirm-producer-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/popconfirm-producer.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderConfirmationProducer = fixture.renderConfirmationProducer;
    const { body, head } = render(profile);
    return { body, head };
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true });
  }
}

test('hydrates the Popconfirm trigger before the first producer runs', async ({ page }) => {
  const profile = confirmationProducerProfiles[0];
  const markup = await serverMarkup(profile);
  await page.goto(`/select-components-hydration.html?case=${profile.id}&hydrate`);
  await page.evaluate(({ body, head }) => {
    const target = document.getElementById('root');
    if (!target) throw new Error('Missing the Popconfirm hydration host');
    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);

  const trigger = page.getByRole('button', { name: 'Remove entry' });
  const original = await trigger.elementHandle();
  await trigger.focus();

  try {
    await page.addScriptTag({ type: 'module', url: '/popconfirm-producer.client.ts' });
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await expect(trigger).toBeFocused();
    expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);

    expect(await observeConfirmationProducers(page, profile)).toEqual(expectedConfirmation(profile));
  }
  finally {
    await original.dispose();
  }
});
