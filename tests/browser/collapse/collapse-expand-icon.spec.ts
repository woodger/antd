import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import reference from '../../reference/ant-design-collapse-expand-icon-reference.json'
  with { type: 'json' };
import type { renderCollapseExpandIcon } from '../fixtures/collapse-expand-icon.server';
import { expect, test } from '../test';
import { observeCollapseExpandIcon } from './collapse-expand-icon-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Собирает исходную серверную разметку тем же SSR Vite, что и публичный пакет. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const url = new URL('../fixtures/collapse-expand-icon.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(url));
    const render: typeof renderCollapseExpandIcon = fixture.renderCollapseExpandIcon;
    return render();
  }
  finally {
    await server.close();
  }
}

test('Collapse applies the current prefix to computed native graphics and preserves click order', async ({ page }) => {
  await page.goto('/select-components-hydration.html');
  await page.addScriptTag({ type: 'module', url: '/collapse-expand-icon.client.ts' });

  expect(await observeCollapseExpandIcon(page)).toEqual(reference.browser.frames);

  const panel = page.locator('.collapse-icon-primary');
  const glyph = panel.locator('[data-authored-icon]');
  const trigger = panel.locator('button[data-collapse-trigger]');
  const mode = page.locator('#collapse-icon-mode');
  await mode.selectOption('button');
  await glyph.focus();
  await mode.selectOption('disabled');

  await expect(glyph).toBeDisabled();
  await expect(trigger).toHaveAccessibleName('Details');
  await expect(trigger).toBeFocused();
});

test('Collapse hydrates an authored button and retains focus when its icon-only renderer changes', async ({ page }, testInfo) => {
  const markup = await serverMarkup(testInfo.outputPath('ssr-cache'));
  await page.goto('/select-components-hydration.html?hydrate');
  const root = page.locator('#root');
  await root.evaluate((target, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);

  const subject = page.locator('.collapse-icon-primary');
  const trigger = subject.locator('button[data-collapse-trigger]');
  const mode = page.locator('#collapse-icon-mode');
  const events = page.locator('#collapse-expand-icon output');
  const original = await trigger.elementHandle();
  await trigger.focus();

  try {
    await page.addScriptTag({ type: 'module', url: '/collapse-expand-icon.client.ts' });
    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(trigger).toHaveAccessibleName('Authored arrow');
    await expect(trigger).toBeFocused();
    expect(await trigger.evaluate((element, before) => element === before, original)).toBe(true);

    const activation = ['author:BUTTON', 'change:details', 'item:details'];
    await trigger.press('Enter');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(events).toHaveText(JSON.stringify(activation));
    await expect(subject.getByRole('region')).toHaveAttribute('aria-labelledby', 'authored-arrow');

    await mode.selectOption('zero');
    await expect(subject.locator('.sample-collapse-expand-icon')).toHaveCount(0);
    await expect(trigger).toHaveAccessibleName('Details');
    await expect(trigger).toBeFocused();
    await trigger.press('Enter');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await mode.selectOption('button');
    await expect(trigger).toHaveAccessibleName('Authored arrow');
    await expect(trigger).toBeFocused();

    const closed = [...activation, 'change:', 'item:details'];
    await expect(events).toHaveText(JSON.stringify(closed));
    await trigger.press('Space');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(events).toHaveText(JSON.stringify([...closed, ...activation]));

    const iconRegion = subject.locator('.sample-collapse-expand-icon');
    await iconRegion.click({ position: { x: 2, y: 2 } });
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
    await expect(events).toHaveText(JSON.stringify([...closed, ...activation, 'change:', 'item:details']));
  }
  finally {
    await original.dispose();
  }
});
