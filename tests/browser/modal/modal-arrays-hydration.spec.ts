import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-modal-arrays-reference.json' with { type: 'json' };
import type { ModalArrayProfile } from '../fixtures/modal-arrays.types';

for (const name of ['modal-mixed', 'modal-footer']) {
  test(`hydrates the original structured surface for ${name}`, async ({ page }) => {
    const entry = reference.cases.find(item => item.name === name);
    if (!entry) {
      throw new Error(`Missing Modal array profile ${name}`);
    }
    const sample = entry as ModalArrayProfile;
    const cache = new URL('../../../.upstream/artifacts/modal-arrays-hydration-', import.meta.url);
    const cacheDir = await mkdtemp(fileURLToPath(cache));
    let server: ViteDevServer | undefined;

    try {
      server = await createServer({
        configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir
      });
      const module = new URL('../fixtures/modal-arrays-hydration.server.ts', import.meta.url);
      const { renderModalArrays } = await server.ssrLoadModule(fileURLToPath(module));
      const { body, head } = renderModalArrays(sample) as { body: string; head: string; };
      await page.goto(`/select-components-hydration.html?sample=${name}`);
      await page.addScriptTag({ type: 'module', url: '/modal-arrays-hydration.client.ts' });
      const root = page.locator('#root');
      await expect(root).toHaveAttribute('data-hydration-ready', 'true');
      await root.evaluate((node, markup) => {
        document.head.insertAdjacentHTML('beforeend', markup.head);
        node.innerHTML = markup.body;
      }, { body, head });

      const dialog = root.locator('dialog.structured-modal');
      const draft = dialog.getByRole('textbox', { name: 'Structured draft', includeHidden: true });
      const marks = dialog.locator('[data-modal-mark]');
      await expect(dialog).toBeHidden();
      const original = await dialog.elementHandle();
      const oldMarks = await marks.elementHandles();
      const oldDraft = await draft.elementHandle();
      await draft.evaluate((field: HTMLInputElement) => { field.value = 'Before hydration'; });

      await root.dispatchEvent('hydrate-modal-arrays');

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAccessibleName('Title 1 Title');
      await expect(marks).toHaveCount(oldMarks.length);
      await expect(draft).toHaveValue('Before hydration');
      expect(await dialog.evaluate((node, before) => node === before, original)).toBe(true);
      expect(await marks.evaluateAll((nodes, before) =>
        nodes.every((node, index) => node === before[index]), oldMarks)).toBe(true);
      expect(await draft.evaluate((node, before) => node === before, oldDraft)).toBe(true);
      await draft.focus();
      await draft.press('Escape');
      await expect(dialog).toBeHidden();
    }
    finally {
      await server?.close();
      await rm(cacheDir, { recursive: true, force: true });
    }
  });
}
