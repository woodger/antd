import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-select-placeholder.json' with { type: 'json' };
import { expectedNativePlaceholder, readSelectPlaceholder } from '../select-placeholder-metrics';
import { expect, test } from '../test';

const url = '/select-components-hydration.html';
const script = { type: 'module', url: '/select-placeholder.client.ts' };

test.use({ locale: 'en-US', timezoneId: 'UTC' });

for (const { profile, initial, inputPlaceholder, interaction } of reference.cases) {
  const owner = profile.autocomplete ? 'AutoComplete' : 'Select';
  test(`${owner} matches the rendered React placeholder for ${profile.id}`, async ({ page }) => {
    await page.goto(`${url}?profile=${profile.id}`);
    await page.addScriptTag(script);
    const host = page.locator('#placeholder-select');
    const editor = host.getByRole('combobox');
    const read = () => host.evaluate(readSelectPlaceholder);

    await expect.poll(read).toEqual(initial);
    const expected = expectedNativePlaceholder(profile.content, initial, inputPlaceholder);
    if (expected === null) {
      await expect(editor).not.toHaveAttribute('placeholder');
    }
    else {
      await expect(editor).toHaveAttribute('placeholder', expected);
    }
    await expect(host.locator('[data-placeholder-marker]')).toHaveCount(initial?.marker ? 1 : 0);
    if (!interaction) {
      return;
    }

    await editor.fill('Al');
    const list = page.getByRole('listbox');
    const option = list.getByRole('option', { name: 'Alpha', exact: true });
    await expect(option).toBeVisible();
    await expect(list).toHaveAccessibleName('Search');
    await expect.poll(read).toEqual(interaction.searched);
    await option.click();
    await expect.poll(read).toEqual(interaction.selected);
    await host.getByRole('button', { name: 'Clear choice', exact: true }).click();
    await expect.poll(read).toEqual(interaction.cleared);
  });
}

/** Replays the server markup and checks which nodes survive hydration and the live update. */
async function expectRichPlaceholderHydration(page: Page, id: string) {
  const sample = reference.cases.find(item => item.profile.id === id);
  if (!sample) {
    throw new Error(`Missing rich placeholder profile ${id}`);
  }

  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-select-placeholder-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/select-placeholder.server.ts', import.meta.url));
    const { renderSelectPlaceholder } = await server.ssrLoadModule(path);
    const { head, body } = renderSelectPlaceholder(sample.profile);
    await page.goto(`${url}?profile=${sample.profile.id}&hydrate`);
    await page.locator('#root').evaluate((root, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      root.innerHTML = body;
    }, { head, body });

    const host = page.locator('#placeholder-select');
    const editor = host.getByRole('combobox');
    const marker = host.locator('[data-placeholder-marker]');
    const original = await editor.elementHandle();
    const originalMarker = await marker.elementHandle();
    await editor.focus();
    await page.addScriptTag(script);

    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await expect.poll(() => host.evaluate(readSelectPlaceholder)).toEqual(sample.initial);
    expect(await marker.evaluate((node, before) => node === before, originalMarker)).toBe(true);

    await page.getByRole('button', { name: 'Update placeholder' }).dispatchEvent('click');

    await expect(marker).toHaveCount(0);
    await expect(editor).toHaveAttribute('placeholder', 'Updated value');
    await expect(editor).toBeFocused();
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
    await original?.dispose();
    await originalMarker?.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

for (const id of ['single-element', 'auto-complete-element']) {
  test(`Hydrates and updates ${id} beside the same focused input`, ({ page }) =>
    expectRichPlaceholderHydration(page, id));
}
