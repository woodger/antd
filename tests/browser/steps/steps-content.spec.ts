import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer } from 'vite';
import source from '../../reference/ant-design-steps-content.json' with { type: 'json' };
import { readStepsContent } from '../steps-content-metrics';
import { expect, test } from '../test';

const script = { type: 'module', url: '/steps-content.client.ts' };
const updateButtonName = 'Update step content';

/** Reads the draft after a transition that should retain its DOM node. */
async function prepareDraft(page: Page) {
  const field = page.getByRole('textbox', { name: 'Step draft', exact: true });
  const original = await field.elementHandle();
  await field.fill('edited draft');
  await field.evaluate(node => (node as HTMLInputElement).setSelectionRange(1, 5));

  return {
    read: () => field.evaluate((node, previous) => ({
      value: (node as HTMLInputElement).value,
      selection: [(node as HTMLInputElement).selectionStart, (node as HTMLInputElement).selectionEnd],
      focused: document.activeElement === node,
      retained: node === previous
    }), original),
    dispose: () => original?.dispose()
  };
}

for (const sample of source.cases) {
  test(`${sample.profile} renders rich slots and retains an edited field on update`, async ({ page }) => {
    await page.goto(`/steps-content.html?profile=${sample.profile}`);
    await page.addScriptTag(script);
    const read = () => page.evaluate(readStepsContent);
    await expect.poll(read).toEqual(sample.initial);
    const draft = await prepareDraft(page);

    await page.getByRole('button', { name: updateButtonName, exact: true }).dispatchEvent('click');

    await expect.poll(read).toEqual(sample.updated);
    expect(await draft.read()).toEqual(sample.draft);
    await draft.dispose();
  });
}

test('Strict hydration retains the edited Timeline field inside rich content', async ({ page }) => {
  const profile = 'timeline';
  const sample = source.cases.find(item => item.profile === profile);
  if (!sample) {
    throw new Error('Missing Timeline content reference');
  }

  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-steps-content-'));
  let server: Awaited<ReturnType<typeof createServer>> | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/steps-content.server.ts', import.meta.url));
    const { renderStepsContent } = await server.ssrLoadModule(path);
    const { head, body } = renderStepsContent(profile);
    await page.goto(`/steps-content.html?profile=${profile}&hydrate`);
    await page.locator('#root').evaluate((root, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      root.innerHTML = body;
    }, { head, body });
    const draft = await prepareDraft(page);

    await page.addScriptTag(script);

    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    expect(await page.evaluate(readStepsContent)).toEqual(sample.initial);
    expect(await draft.read()).toEqual(sample.draft);
    await draft.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
