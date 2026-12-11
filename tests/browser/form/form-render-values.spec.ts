import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import reference from '../../reference/ant-design-form-render-values-reference.json'
  with { type: 'json' };
import type { renderFormValues } from '../fixtures/form-render-values.server';
import { expect, test } from '../test';
import {
  formRenderProfiles, observeFormRenderer, observeFormItemRenderer, observeFormListRenderer,
  observeFormMarkRenderer
} from './form-render-values-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

const observe = {
  form: observeFormRenderer,
  item: observeFormItemRenderer,
  list: observeFormListRenderer,
  mark: observeFormMarkRenderer
};

/** Компилирует SSR-фикстуры из той же сборки, что и клиентский пакет. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const entry = fileURLToPath(new URL('../fixtures/form-render-values.server.ts', import.meta.url));
    const module = await server.ssrLoadModule(entry);
    const render: typeof renderFormValues = module.renderFormValues;
    return new Map(formRenderProfiles.map(profile => {
      const { body, head } = render(profile);
      return [profile, { body, head }];
    }));
  }
  finally {
    await server.close();
  }
}

for (const profile of formRenderProfiles) {
  test(`computed ${profile} content matches Ant Design React`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/form-render-values.client.ts' });

    expect(await observe[profile](page)).toEqual(reference.profiles[profile]);
  });
}

test.describe('strict hydration', () => {
  let markup: Awaited<ReturnType<typeof serverMarkup>>;
  test.beforeAll(async () => {
    markup = await serverMarkup(test.info().outputPath('ssr-cache'));
  });

  for (const profile of formRenderProfiles) {
    test(`preserves the ${profile} editor and accepts the next edit`, async ({ page }) => {
      const rendered = markup.get(profile);
      if (!rendered) {
        throw new Error(`Missing server markup for ${profile}`);
      }

      await page.goto(`/select-components-hydration.html?profile=${profile}&hydrate`);
      const target = page.locator('#root');
      await target.evaluate((node, { body, head }) => {
        document.head.insertAdjacentHTML('beforeend', head);
        node.innerHTML = body;
      }, rendered);

      const editor = target.locator('#render-editor');
      await editor.focus();
      const original = await editor.elementHandle();
      try {
        await page.addScriptTag({ type: 'module', url: '/form-render-values.client.ts' });
        await expect(target).toHaveAttribute('data-hydrated', 'true');

        await expect(editor).toBeFocused();
        expect(await editor.evaluate((node, first) => node === first, original)).toBe(true);
        expect(await observe[profile](page)).toEqual(reference.profiles[profile]);
      }
      finally {
        await original.dispose();
      }
    });
  }
});
