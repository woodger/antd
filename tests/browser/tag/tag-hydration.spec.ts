import { fileURLToPath } from 'node:url';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer as createHttpServer } from 'node:http';
import { createServer, type ViteDevServer } from 'vite';
import { test, expect } from '../test';
import type { renderTagRichContent } from '../fixtures/tag-rich-content.server';
import { observeTagRichContent, tagRichContentProfiles, tagRichViewport } from './tag-rich-content-driver';
import richContent from '../../reference/ant-design-tag-rich-content-reference.json' with { type: 'json' };

let server: ViteDevServer;
let cache: string;

test.beforeAll(async () => {
  // HMR compile options must coincide with client; host without listen does not open HTTP/WS port.
  const hmrHost = createHttpServer();
  cache = await mkdtemp(join(tmpdir(), 'antd-tag-hydration-'));
  server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: hmrHost }, watch: null },
    appType: 'custom',
    cacheDir: cache
  });
});

test.afterAll(async () => {
  await server?.close();
  if (cache) await rm(cache, { recursive: true, force: true });
});

for (const name of ['link-close', 'icon-snippet', 'reactive-aria', 'close-description']) {
  test(`Tag preserves SSR DOM and focused close control for ${name}`, async ({ page }) => {
    const module = await server.ssrLoadModule(fileURLToPath(new URL(
      '../fixtures/tag-close-hydration.server.ts', import.meta.url
    )));
    const rendered = module.renderTagClose(name);
    await page.goto(`/tag-close-hydration.html?name=${name}`);
    await page.evaluate(({ head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      document.getElementById('root')!.innerHTML = body;
    }, { head: rendered.head, body: rendered.body });
    const close = page.locator('[data-ant-tag-close]');
    if (name === 'close-description') {
      await expect(close).toHaveAccessibleDescription('Keeps the draft');
    }

    await page.addScriptTag({ type: 'module', url: '/tag-close-hydration.client.ts' });
    await page.waitForFunction(() => window.tagCloseHydration?.ready);

    if (name === 'close-description') {
      await expect(close).toHaveAccessibleDescription('Keeps the draft');
    }
    expect(await page.evaluate(() => {
      const state = window.tagCloseHydration!;
      return {
        focusedBefore: state.focusedBefore,
        rootPreserved: state.root === document.querySelector('[data-tag-api-root]'),
        closePreserved: state.close === document.querySelector('.ant-tag-close-icon'),
        focusedAfter: state.close === document.activeElement
      };
    })).toEqual({
      focusedBefore: true,
      rootPreserved: true,
      closePreserved: true,
      focusedAfter: true
    });
    await expect(page.getByRole('status', { name: 'Tag close events' })).toHaveText('[]');
  });
}

test('Tag hydrates the composed close control and group without replacing the authored nodes', async ({
  page
}) => {
  const profile = tagRichContentProfiles.find(entry => entry.contextClose);
  const captured = richContent.cases.find(entry => entry.profile === profile?.id);
  if (!profile || !captured) {
    throw new Error('Missing the provider close reference');
  }

  const path = fileURLToPath(new URL('../fixtures/tag-rich-content.server.ts', import.meta.url));
  const fixture = await server.ssrLoadModule(path);
  const render: typeof renderTagRichContent = fixture.renderTagRichContent;
  const { head, body } = render(profile);
  await page.setViewportSize(tagRichViewport);
  await page.goto(`/tag-close-hydration.html?case=${profile.id}&hydrate`);
  await page.evaluate(({ head, body }) => {
    const root = document.getElementById('root');
    if (!root) {
      throw new Error('Missing the server-rendered Tag host');
    }

    document.head.insertAdjacentHTML('beforeend', head);
    root.innerHTML = body;
  }, { head, body });

  const close = page.locator('#tag-rich-primary .ant-tag-close-icon');
  const authored = page.locator('[data-tag-content-part="tag-label"], [data-tag-content-part="group-label"]');
  await expect(authored).toHaveCount(2);
  const originals = await authored.elementHandles();
  await close.focus();
  try {
    await page.addScriptTag({ type: 'module', url: '/tag-rich-content.client.ts' });
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await expect(close).toBeFocused();
    await expect(authored).toHaveCount(2);
    expect(await authored.evaluateAll((nodes, before) => nodes.every((node, index) => node === before[index]),
      originals)).toBe(true);

    await close.blur();
    expect(await observeTagRichContent(page)).toEqual({ frames: captured.frames, sameNodes: captured.sameNodes });
  }
  finally {
    for (const original of originals) {
      await original.dispose();
    }
  }
});
