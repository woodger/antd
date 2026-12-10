import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import observation from '../../reference/ant-design-popup-mount-host-observation.json'
  with { type: 'json' };
import type { renderPopupMountHost } from '../fixtures/popup-mount-host.server';
import { expect, test } from '../test';

test.use({ viewport: observation.reference.viewport, locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone, reducedMotion: 'reduce' });

type Observation = (typeof observation.cases)[number];

/** Compares the lifecycle trace as well as removal of the actual portaled field. */
async function expectLifecycle(page: Page, sample: Observation, mounts = sample.mounts) {
  let selector = '#mount-destination #mount-draft';
  if (sample.family === 'tooltip-unique') selector = 'body > [data-ant-tooltip-unique] #mount-draft';
  else if (sample.start === 'default' || sample.start === 'body-fallback') {
    selector = 'body > :not(#app) #mount-draft';
  }
  else if (sample.start === 'inline') selector = '#mount-source-form #mount-draft';
  const field = page.locator(selector);
  const log = page.locator('#mount-log');
  await expect(field).toBeAttached();
  await expect.poll(async () => JSON.parse(await log.textContent() || '[]')).toEqual(mounts);
  await expect(log).toHaveAttribute('data-releases', String(sample.releasesWhileMounted));
  if (sample.start === 'forced' || sample.start === 'forced-zero') await expect(field).toBeHidden();
  else await expect(field).toBeVisible();

  await page.locator('#mount-remove').evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.locator('#mount-draft')).toHaveCount(0);
  await expect(log).toHaveAttribute('data-releases', String(sample.releasesAfterRemoval));
}

for (const sample of observation.cases) {
  test(`${sample.family} mounts authored content in its ${sample.start} portal`, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'popup-mount-host',
      family: sample.family, start: sample.start });
    await page.goto('/?' + query);
    if (sample.family === 'mentions') {
      await expect(page.locator('#mount-draft')).toHaveCount(0);
      await page.locator('textarea').pressSequentially('@o');
    }
    else if (sample.start.endsWith('requested') || ['ready', 'body-fallback'].includes(sample.start)) {
      await expect(page.locator('#mount-draft')).toHaveCount(0);
      await page.locator('#mount-open').evaluate((button: HTMLButtonElement) => button.click());
    }
    await expectLifecycle(page, sample);
  });
}

const noticeFamilies = ['message', 'notification'];
const hydrationCases = ['popover', 'tree-select', 'cascader', 'tooltip', 'menu', 'color-picker']
  .map(family => ({ family, start: 'open' }));
hydrationCases.push(...noticeFamilies.flatMap(family =>
  ['open', 'bound-open', 'browser-container-open'].map(start => ({ family, start }))));

for (const { family, start } of hydrationCases) {
  const notice = noticeFamilies.includes(family);
  const lifecycle = notice ? 'hydrates the field before moving its server surface'
    : 'hydrates the field in the destination before its attachment';

  test(`${family} ${lifecycle} (${start})`, async ({ page }) => {
    const sourceStart = start === 'browser-container-open' ? 'open' : start;
    const sample = observation.cases.find(item => item.family === family && item.start === sourceStart);
    if (!sample) throw new Error(`Missing initial ${family} ${start} observation`);
    const directory = new URL('../../../.upstream/artifacts/popup-mount-hydration-', import.meta.url);
    const cacheDir = await mkdtemp(fileURLToPath(directory));
    let server: ViteDevServer | undefined;

    try {
      server = await createServer({
        configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir
      });
      const file = fileURLToPath(new URL('../fixtures/popup-mount-host.server.ts', import.meta.url));
      const module = await server.ssrLoadModule(file);
      const render: typeof renderPopupMountHost = module.renderPopupMountHost;
      const { body, head } = render(family, start);

      const query = new URLSearchParams({ family, start });
      await page.goto('/select-components-hydration.html?' + query);
      const root = page.locator('#root');
      await root.evaluate((node, markup) => {
        document.head.insertAdjacentHTML('beforeend', markup.head);
        node.innerHTML = markup.body;
      }, { body, head });
      const original = await root.locator('#mount-source-form #mount-draft').elementHandle();
      try {
        await original.evaluate((field: HTMLInputElement) => { field.value = 'Before hydration'; });
        await page.addScriptTag({ type: 'module', url: '/popup-mount-host.client.ts' });
        await expect(root).toHaveAttribute('data-hydrated', 'true');

        const destination = root.locator('#mount-destination #mount-draft');
        await expect(destination).toHaveValue('Before hydration');
        expect(await destination.evaluate((field, previous) => field === previous, original)).toBe(true);
        const mounts = notice ? [{ host: 'inline', form: 'mount-source-form' }] : sample.mounts;
        await expectLifecycle(page, sample, mounts);
      }
      finally {
        await original.dispose();
      }
    }
    finally {
      await server?.close();
      await rm(cacheDir, { recursive: true });
    }
  });
}

for (const family of noticeFamilies) {
  test(`${family} mounts in the holder's DOM context without a getter`, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'popup-mount-host', family, start: 'inline' });
    await page.goto('/?' + query);
    await expectLifecycle(page, {
      family, start: 'inline', mounts: [{ host: 'inline', form: 'mount-source-form' }],
      releasesWhileMounted: 0, releasesAfterRemoval: 1
    });
  });
}
