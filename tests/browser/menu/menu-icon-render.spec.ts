import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-menu-icon-render-reference.json'
  with { type: 'json' };
import type { renderMenuIcons } from '../fixtures/menu-icon-render.server';
import { expect, test } from '../test';
import { menuIconProfiles, observeMenuIconRenders, type MenuIconProfile }
  from './menu-icon-render-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Looks up the published content and event observations for one menu profile. */
function expectedIcons(profile: MenuIconProfile) {
  const entry = reference.cases.find(entry => entry.profile === profile.id);
  if (!entry) {
    throw new Error('Missing the published Menu icon measurement for ' + profile.id);
  }

  const { frames, focused, sameTitle, rows, events } = entry;
  return { frames, focused, sameTitle, rows, events };
}

for (const profile of menuIconProfiles) {
  test(`matches the published state-driven switcher and item icons for ${profile.id}`,
    async ({ page }) => {
      await page.goto(`/select-components-hydration.html?case=${profile.id}`);
      await page.addScriptTag({ type: 'module', url: '/menu-icon-render.client.ts' });

      if (profile.id === 'dropdown') {
        const title = page.getByRole('menuitem', { name: 'Outer', exact: true });
        await expect(title.locator('[aria-hidden=true] > [data-rendered-menu-icon]')).toHaveText('+');
      }
      else {
        const title = page.locator('.icon-probe-outer > [role=menuitem]');
        await expect(title.locator(':scope > [data-rendered-menu-icon]')).toHaveText('+');
      }

      expect(await observeMenuIconRenders(page, profile)).toEqual(expectedIcons(profile));
    });
}

/** Compiles the SSR fixture against the built package in an isolated Vite cache. */
async function serverMarkup(profile: MenuIconProfile) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-menu-icon-render-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/menu-icon-render.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderMenuIcons = fixture.renderMenuIcons;
    const { body, head } = render(profile);
    return { body, head };
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true });
  }
}

test('hydrates an authored Menu icon on the same focused title and reapplies state changes',
  async ({ page }) => {
    const profile = menuIconProfiles[0];
    const markup = await serverMarkup(profile);
    await page.goto(`/select-components-hydration.html?case=${profile.id}&hydrate`);
    await page.evaluate(({ body, head }) => {
      const target = document.getElementById('root');
      if (!target) {
        throw new Error('Missing the Menu hydration host');
      }
      document.head.insertAdjacentHTML('beforeend', head);
      target.innerHTML = body;
    }, markup);
    const title = page.locator('.icon-probe-outer > [role=menuitem]');
    const original = await title.elementHandle();
    await title.focus();

    try {
      await page.addScriptTag({ type: 'module', url: '/menu-icon-render.client.ts' });
      await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
      await expect(title).toBeFocused();
      expect(await title.evaluate((node, before) => node === before, original)).toBe(true);

      expect(await observeMenuIconRenders(page, profile)).toEqual(expectedIcons(profile));
    }
    finally {
      await original.dispose();
    }
  });
