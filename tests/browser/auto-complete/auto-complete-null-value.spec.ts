import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-auto-complete-null-value-reference.json'
  with { type: 'json' };
import type { renderNullableCompletion } from '../fixtures/auto-complete-null-value.server';
import { expect, test } from '../test';
import { nullableCompletionEditors, observeNullableCompletion } from './auto-complete-null-value-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Renders both editor variants against the current package in a server-only graph. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const entry = fileURLToPath(new URL('../fixtures/auto-complete-null-value.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(entry);
    const render: typeof renderNullableCompletion = fixture.renderNullableCompletion;
    return { input: render('input'), textarea: render('textarea') };
  }
  finally {
    await server.close();
  }
}

test('AutoComplete treats null as controlled empty text through hydration and owner updates', async ({ page }, testInfo) => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    repeat: 2
  });
  const frames = await serverMarkup(testInfo.outputPath('ssr-cache'));

  for (const type of nullableCompletionEditors) {
    await test.step(type, async () => {
      await page.goto(`/select-components-hydration.html?editor=${type}`);
      const root = page.locator('#root');
      await root.evaluate((node, { head, body }) => {
        document.head.insertAdjacentHTML('beforeend', head);
        node.innerHTML = body;
      }, frames[type]);

      const editor = page.getByRole('combobox', { name: 'Nullable completion', exact: true });
      await expect(editor).toHaveValue('');
      const before = await editor.elementHandle();
      try {
        await page.addScriptTag({ type: 'module', url: '/auto-complete-null-value.client.ts' });
        await expect(root).toHaveAttribute('data-hydrated', 'true');
        expect(await editor.evaluate((node, original) => node === original, before)).toBe(true);

        const form = page.locator('#nullable-completion-form');
        const readFormValue = () => form.evaluate((node: HTMLFormElement) => new FormData(node).get('query'));
        expect(await readFormValue()).toBe('');
        expect(await observeNullableCompletion(page)).toEqual(reference.browser);
        expect(await readFormValue()).toBe('new');
      }
      finally {
        await before?.dispose();
      }
    });
  }
});
