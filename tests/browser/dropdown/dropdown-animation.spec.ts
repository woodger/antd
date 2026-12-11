import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import registry from '../../porting-registry';
import reference from '../fixtures/ant-design-dropdown-animation-reference.json' with { type: 'json' };
import type { renderDropdownAnimation } from '../fixtures/dropdown-animation.server';
import {
  dropdownAnimationCss, dropdownAnimationProfiles, observeDropdownAnimation, type DropdownAnimationProfile
} from './dropdown-animation-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'no-preference'
});

test.beforeEach(() => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
  });
});

/** Mounts each profile against the built package and installs its authored phase CSS. */
async function mountAnimation(page: Page, profile: DropdownAnimationProfile) {
  await page.goto(`/select-components-hydration.html?profile=${profile}`);
  await page.addStyleTag({ content: dropdownAnimationCss });
  await page.addScriptTag({ type: 'module', url: '/dropdown-animation.client.ts' });
}

for (const profile of dropdownAnimationProfiles) {
  test(`${profile} follows the pinned animation and transition selection`, async ({ page }) => {
    await mountAnimation(page, profile);

    expect(await observeDropdownAnimation(page, profile)).toEqual(reference.cases[profile]);
  });
}

test('a named Dropdown animation settles without CSS movement in reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mountAnimation(page, 'dropdown-priority');

  const { opened, closed, reopened, hidden, sameEditor } = await observeDropdownAnimation(page, 'dropdown-priority');
  expect(opened.motion).toBeNull();
  expect(closed.motion).toBeNull();
  expect(reopened.motion).toBeNull();
  expect(reopened.after).toEqual([true, false, true]);
  expect(hidden).toBe('Edited');
  expect(sameEditor).toBe(true);
});

test('strictly hydrates the original trigger before the named animation runs', async ({ page }) => {
  const profile = 'dropdown-priority';
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-dropdown-animation-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/dropdown-animation.server.ts', import.meta.url));
    const render: typeof renderDropdownAnimation = (await server.ssrLoadModule(path)).renderDropdownAnimation;
    await page.goto(`/select-components-hydration.html?profile=${profile}&hydrate`);
    await page.addStyleTag({ content: dropdownAnimationCss });
    const root = page.locator('#root');
    await root.evaluate((node, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, render(profile));
    const trigger = page.locator('#animation-trigger');
    const original = await trigger.elementHandle();
    await trigger.focus();

    await page.addScriptTag({ type: 'module', url: '/dropdown-animation.client.ts' });

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(trigger).toBeFocused();
    expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);
    await original.dispose();
    expect(await observeDropdownAnimation(page, profile)).toEqual(reference.cases[profile]);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { force: true, recursive: true });
  }
});
