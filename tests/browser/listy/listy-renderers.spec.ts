import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import reference from '../../reference/ant-design-listy-renderers.json' with { type: 'json' };
import type { renderListyRenderers } from '../fixtures/listy-renderers.server';
import { expect, test } from '../test';
import { listyRendererProfiles, observeListyRenderers, type ListyRendererProfile }
  from './listy-renderers-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

for (const profile of listyRendererProfiles) {
  test(`Listy matches the computed content in ${profile}`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/listy-renderers.client.ts' });

    expect(await observeListyRenderers(page, profile)).toEqual(reference.profiles[profile]);
  });
}

/** Compiles server markup with the same built package as the client. */
async function serverMarkup(profile: ListyRendererProfile, cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const url = new URL('../fixtures/listy-renderers.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(url));
    const render: typeof renderListyRenderers = fixture.renderListyRenderers;
    return render(profile);
  }
  finally {
    await server.close();
  }
}

for (const profile of ['raw-grouped', 'virtual-sticky'] as const) {
  test(`Listy hydrates ${profile} contents and retains the edited server row`, async ({ page }, info) => {
    const markup = await serverMarkup(profile, info.outputPath('ssr-cache'));
    await page.goto(`/select-components-hydration.html?profile=${profile}&hydrate`);
    const root = page.locator('#root');
    await root.evaluate((target, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      target.innerHTML = body;
    }, markup);
    const editor = page.getByRole('textbox', { name: 'Row draft' });
    const row = page.getByText('0|0|initial|true|<tag>|0', { exact: true });
    const [beforeEditor, beforeRow] = await Promise.all([editor.elementHandle(), row.elementHandle()]);
    await editor.fill('Server row draft');
    await editor.evaluate(node => (node as HTMLInputElement).setSelectionRange(2, 7));

    try {
      await page.addScriptTag({ type: 'module', url: '/listy-renderers.client.ts' });

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(editor).toHaveValue('Server row draft');
      await expect(editor).toBeFocused();
      expect(await editor.evaluate((node, original) => node === original, beforeEditor)).toBe(true);
      expect(await row.evaluate((node, original) => node === original, beforeRow)).toBe(true);
      expect(await editor.evaluate((node: HTMLInputElement) => [
        node.selectionStart, node.selectionEnd
      ])).toEqual([2, 7]);
    }
    finally {
      await Promise.all([beforeEditor.dispose(), beforeRow.dispose()]);
    }
  });
}
