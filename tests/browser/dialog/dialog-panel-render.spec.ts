import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import reference from '../../reference/ant-design-dialog-panel-render-reference.json'
  with { type: 'json' };
import type { renderDialogPanelFixture } from '../fixtures/dialog-panel-render.server';
import { expect, test } from '../test';
import { dialogPanelProfiles, observeDialogPanel, type DialogPanelProfile } from './dialog-panel-render-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Компилирует серверную панель с той же сборкой, что и браузерный тест. */
async function serverMarkup(profile: DialogPanelProfile, cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const entry = new URL('../fixtures/dialog-panel-render.server.ts', import.meta.url);
    const module = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderDialogPanelFixture = module.renderDialogPanelFixture;
    return render(profile);
  }
  finally {
    await server.close();
  }
}

for (const profile of dialogPanelProfiles) {
  test(`computed panel matches React rendering and close lifecycle for ${profile.id}`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/dialog-panel-render.client.ts' });

    expect(await observeDialogPanel(page, profile)).toEqual(reference.profiles[profile.id]);
    if (profile.kind === 'drawer') {
      await expect(page.locator('[data-ref-present]')).toHaveAttribute('data-ref-present', 'false');
    }
  });
}

test('Modal hydrates a forced computed panel, preserving its container and opener', async ({ page }, testInfo) => {
  const profile = dialogPanelProfiles[1];
  const markup = await serverMarkup(profile, testInfo.outputPath('ssr-cache'));
  await page.goto(`/select-components-hydration.html?profile=${profile.id}&hydrate`);
  const host = page.locator('#root');
  await host.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);

  const copy = host.locator('[data-panel-copy]');
  const opener = host.getByRole('button', { name: 'Open panel' });
  const originalPanel = await copy.elementHandle();
  await opener.focus();

  try {
    await page.addScriptTag({ type: 'module', url: '/dialog-panel-render.client.ts' });
    await expect(host).toHaveAttribute('data-hydrated', 'true');
    await expect(opener).toBeFocused();
    expect(await copy.evaluate((node, first) => node === first, originalPanel)).toBe(true);
    expect(await observeDialogPanel(page, profile)).toEqual(reference.profiles[profile.id]);
  }
  finally {
    await originalPanel.dispose();
  }
});

test('Contextual and static confirmations render the computed copy and keep their actions',
  async ({ page }) => {
    await page.goto('/select-components-hydration.html?confirmations');
    await page.addScriptTag({ type: 'module', url: '/dialog-panel-render.client.ts' });

    for (const [index, name] of ['contextual', 'static'].entries()) {
      await page.getByRole('button', { name: `Open ${name} panel` }).click();
      const panel = page.locator('[data-panel-copy]');
      await expect(panel).toHaveClass(/ant-modal-container.*authored-panel/);
      await expect(panel).toHaveCSS('outline-offset', '6px');
      await expect(panel.getByText('Confirmation content')).toBeVisible();
      await panel.getByRole('button', { name: 'Confirm panel', exact: true }).click();
      await expect(page.locator('[data-confirmations-closed]')).toHaveText(String(index + 1));
      await expect(panel).toHaveCount(0);
    }
  });
