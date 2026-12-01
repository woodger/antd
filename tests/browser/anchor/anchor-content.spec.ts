import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ElementHandle, Locator, Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-anchor-content-reference.json' with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

const selectors = ['a[href="#team"]', 'a[href="#summary"]', '[data-anchor-heading]'];

/** Starts the packaged Anchor fixture in the chosen axis and writing direction. */
async function startFixture(page: Page, direction: string, hydrate = false) {
  const path = '/select-components-hydration.html?direction=' + direction;
  await page.goto(path + (hydrate ? '&hydrate' : ''));
  await page.evaluate(rtl => { document.documentElement.dir = rtl ? 'rtl' : 'ltr'; },
    direction === 'horizontal');
  await page.addScriptTag({ type: 'module', url: '/anchor-content.client.ts' });

  return page.locator('#probe-anchor');
}

/** Reads link text and title attributes alongside focus and original DOM identity. */
function readFrame(root: Locator, original: ElementHandle[]) {
  return root.evaluate((node, { selectors, original }) => ({
    links: Array.from(node.querySelectorAll('a'), link => ({
      href: link.getAttribute('href'), title: link.getAttribute('title'), text: link.textContent
    })),
    focused: node.querySelector(selectors[0]) === document.activeElement,
    same: selectors.map((selector, index) => node.querySelector(selector) === original[index])
  }), { selectors, original });
}

for (const { direction, frames, activation } of reference.cases) {
  test('keeps structured Anchor names and keyboard navigation in ' + direction, async ({ page }) => {
    const root = await startFixture(page, direction);
    const original = await Promise.all(
      selectors.map(selector => root.locator(selector).elementHandle())
    );
    await root.getByRole('link', { name: 'Team First 0', exact: true }).focus();

    await expect.poll(() => readFrame(root, original)).toEqual(frames[0]);
    await setStylePhase(page, 1);
    await expect(root.getByRole('link', { name: 'Team Second 0', exact: true })).toBeFocused();
    await expect.poll(() => readFrame(root, original)).toEqual(frames[1]);

    const before = await page.evaluate(() => history.length);
    await page.keyboard.press('Enter');

    await expect.poll(() => page.evaluate(before => ({
      hash: location.hash, historyDelta: history.length - before,
      events: document.querySelector('#probe-events')?.textContent,
      active: document.querySelector('[data-ant-anchor-title-active]')?.getAttribute('href'),
      focused: document.activeElement?.getAttribute('href') === '#team'
    }), before)).toEqual(activation);
  });
}

test('strictly hydrates a focused Anchor link with structured title content', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-anchor-content-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/anchor-content.server.ts', import.meta.url);
    const { renderAnchorContent } = await server.ssrLoadModule(fileURLToPath(fixture));
    const { body, head }: { body: string; head: string; } = renderAnchorContent('vertical');
    const root = await startFixture(page, 'vertical', true);
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration-ready', 'true');
    await target.evaluate((node, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, { body, head });
    const original = await Promise.all(
      selectors.map(selector => root.locator(selector).elementHandle())
    );
    await root.getByRole('link', { name: 'Team First 0', exact: true }).focus();

    await target.dispatchEvent('hydrate-anchor-content');

    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await expect.poll(() => readFrame(root, original)).toEqual(reference.cases[0].frames[0]);
    await page.keyboard.press('Enter');
    await expect(page.locator('#probe-events')).toHaveText(reference.cases[0].activation.events);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
