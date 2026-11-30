import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-notice-arrays-reference.json' with { type: 'json' };
import type { NoticeArrayProfile } from '../fixtures/notice-arrays.types';

for (const name of ['message-open', 'notification-mixed']) {
  test(`hydrates the original structured ${name} notice before moving it`, async ({ page }) => {
    const entry = reference.cases.find(item => item.name === name);
    if (!entry) {
      throw new Error(`Missing notice profile ${name}`);
    }
    const sample = entry as NoticeArrayProfile;
    const cache = new URL('../../../.upstream/artifacts/notice-arrays-hydration-', import.meta.url);
    const cacheDir = await mkdtemp(fileURLToPath(cache));
    let server: ViteDevServer | undefined;

    try {
      server = await createServer({
        configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir
      });
      const module = new URL('../fixtures/notice-arrays-hydration.server.ts', import.meta.url);
      const { renderNoticeArrays } = await server.ssrLoadModule(fileURLToPath(module));
      const { body, head } = renderNoticeArrays(sample) as { body: string; head: string; };
      await page.goto(`/select-components-hydration.html?sample=${name}`);
      await page.addScriptTag({ type: 'module', url: '/notice-arrays-hydration.client.ts' });
      const root = page.locator('#root');
      await expect(root).toHaveAttribute('data-hydration-ready', 'true');
      await root.evaluate((node, markup) => {
        document.head.insertAdjacentHTML('beforeend', markup.head);
        node.innerHTML = markup.body;
      }, { body, head });

      const selector = `[data-ant-${sample.family}-notice]`;
      const notice = root.locator(selector);
      const marks = notice.locator('[data-notice-mark]');
      const opener = root.getByRole('button', { name: 'Open structured notice', exact: true });
      await expect(notice).toBeHidden();
      const original = await notice.elementHandle();
      const oldMarks = await marks.elementHandles();
      expect(oldMarks.length).toBeGreaterThan(0);
      await opener.focus();

      await root.dispatchEvent('hydrate-notice-arrays');

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(root.locator(`#notice-portal ${selector}`)).toBeVisible();
      await expect(opener).toBeFocused();
      await expect(marks).toHaveCount(oldMarks.length);
      expect(await notice.evaluate((node, before) => node === before, original)).toBe(true);
      expect(await marks.evaluateAll((nodes, before) =>
        nodes.every((node, index) => node === before[index]), oldMarks)).toBe(true);
      if (sample.family === 'notification') {
        await expect(notice).toHaveAccessibleName('Title 1 Title');
        await notice.getByRole('button', { name: 'Action', exact: true }).press('Enter');
        await expect(root.locator('#notice-presses')).toHaveText('1');
      }
    }
    finally {
      await server?.close();
      await rm(cacheDir, { recursive: true, force: true });
    }
  });
}
