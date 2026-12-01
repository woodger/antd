import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ElementHandle, Locator, Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import { setStylePhase } from '../style/css-object-probe';
import reference from '../fixtures/ant-design-menu-content-reference.json' with { type: 'json' };

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

const displayed = ['.probe-project', '.probe-branch > [role=menuitem]', '.probe-leaf'];
const marker = '[data-menu-leading]';

/** Reads visible row contents, focus and identity of the leading icon's own node. */
function readFrame(root: Locator, original: ElementHandle[]) {
  return root.evaluate((node, { displayed, marker, original }) => {
    const items = displayed.map(selector => node.querySelector(selector));
    const leading = node.querySelector(marker);

    return {
      entries: items.map(item => item?.textContent.trimEnd()),
      flatIcon: leading?.parentElement === items[0],
      focus: document.activeElement === items[0],
      same: [...items, leading].map((item, index) => item === original[index])
    };
  }, { displayed, marker, original });
}

/** Opens the fixture with its writing direction in place before the module runs. */
async function openFixture(page: Page, direction: string, hydrate = false) {
  const path = '/select-components-hydration.html?dir=' + direction;
  await page.goto(path + (hydrate ? '&hydrate' : ''));
  await page.evaluate(direction => { document.documentElement.dir = direction; }, direction);
}

for (const sample of reference.cases) {
  test('renders authored Menu content across surfaces in ' + sample.direction, async ({ page }) => {
    await openFixture(page, sample.direction);
    await page.addScriptTag({ type: 'module', url: '/menu-content.client.ts' });
    const root = page.locator('.probe-primary');
    const original = await Promise.all(
      [...displayed, marker].map(selector => root.locator(selector).elementHandle())
    );
    const [project, branch, leaf] = displayed.map(selector => root.locator(selector));
    await project.focus();

    await expect.poll(() => readFrame(root, original)).toEqual(sample.frames[0]);
    await setStylePhase(page, 1);
    await expect.poll(() => readFrame(root, original)).toEqual(sample.frames[1]);

    await project.press('Enter');
    await page.keyboard.press('ArrowDown');
    await expect(branch).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(leaf).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#probe-events')).toHaveText(JSON.stringify(sample.events));

    await expect(page.getByRole('tooltip')).toHaveText(sample.hint);
    const settings = page.locator('.probe-collapsed').getByRole('menuitem', { name: 'Settings' });
    await expect(settings).not.toHaveAttribute('title');
    const more = page.locator('.probe-overflow').getByRole('menuitem', { name: sample.more });
    await more.click();
    const commands = page.getByRole('menuitem').filter({ hasText: /deliberately long/ });
    await expect(commands).toHaveText(sample.commands);
    await more.click();
    await expect(commands).toHaveCount(0);

    const trigger = page.getByRole('button', { name: 'Actions', exact: true });
    await trigger.press('Enter');
    const command = page.getByRole('menuitem', { name: 'Copy', exact: true });
    await expect(command).toHaveText(sample.dropdown);
    await expect(command.locator('[data-menu-badge]')).toBeVisible();
    await page.getByRole('menuitem', { name: 'Archive', exact: true }).focus();
    await page.keyboard.press('c');
    await expect(command).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#probe-dropdown-events')).toHaveText(JSON.stringify(sample.dropEvents));
    await expect(trigger).toBeFocused();

    const extras = await page.locator('.probe-empty-extra > [role=menuitem]').evaluateAll(rows =>
      rows.map(row => Boolean(row.querySelector('.ant-menu-item-extra')))
    );
    expect(extras).toEqual(sample.extra);
  });
}

test('hydrates structured Menu nodes while the authored row has focus', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-menu-content-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const entry = fileURLToPath(new URL('../fixtures/menu-content.server.ts', import.meta.url));
    const { renderMenuContent } = await server.ssrLoadModule(entry);
    const { body, head }: { body: string; head: string; } = renderMenuContent('ltr');
    await openFixture(page, 'ltr', true);
    const target = page.locator('#root');
    await target.evaluate((node, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, { body, head });
    const root = target.locator('.probe-primary');
    const original = await Promise.all(
      [...displayed, marker].map(selector => root.locator(selector).elementHandle())
    );
    await root.locator(displayed[0]).focus();
    await page.addScriptTag({ type: 'module', url: '/menu-content.client.ts' });

    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await expect.poll(() => readFrame(root, original)).toEqual(reference.cases[0].frames[0]);
    await setStylePhase(page, 1);
    await expect.poll(() => readFrame(root, original)).toEqual(reference.cases[0].frames[1]);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
