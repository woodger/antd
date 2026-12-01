import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-cascader-path-identity-reference.json'
  with { type: 'json' };
import type { IdentityProfile } from '../fixtures/CascaderPathIdentityFixture.svelte';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

const menu = '.ant-cascader-dropdown:visible';

/** Opens one identity scenario with a blank query and selection. */
async function openFixture(page: Page, profile: IdentityProfile) {
  await page.goto('/cascader-path-identity.html?profile=' + profile);
  return page.getByRole('combobox', { name: 'Identity editor' });
}

const paths = {
  mixed: [0],
  empty: [null],
  separator: ['north__RC_CASCADER_SPLIT__ridge']
};

for (const profile of ['mixed', 'empty', 'separator'] as const) {
  test(`Cascader publishes the clicked path and its option for ${profile}`, async ({ page }) => {
    const original = reference.react[profile];
    const [label] = original.before;
    const editor = await openFixture(page, profile);
    if (profile === 'separator') {
      await editor.fill('Ridge');
    }
    else {
      await editor.click();
    }
    const popup = page.locator(menu);
    const options = popup.locator('.ant-cascader-menu-item-content');
    const clicked = popup.getByRole('menuitemcheckbox', { name: label, exact: true });
    await expect(options).toHaveText(original.before);

    await clicked.click();

    const events = [...original.events.slice(0, -1), ['change', [paths[profile]], [[label]]]];
    await expect(page.locator('#identity-events')).toHaveText(JSON.stringify(events));
    await expect(clicked).toHaveAttribute('aria-checked', 'true');
    await expect(editor).toBeFocused();
  });
}

test('Cascader assigns distinct active descendants and tag owners to typed zero paths', async ({ page }) => {
  const editor = await openFixture(page, 'mixed');
  const popup = page.locator(menu);
  const numeric = popup.getByRole('menuitemcheckbox', { name: 'Numeric zero', exact: true });
  const textual = popup.getByRole('menuitemcheckbox', { name: 'Text zero', exact: true });
  const active = popup.locator('[data-cascader-active="true"] button');

  await editor.fill('zero');
  await editor.press('ArrowDown');

  const numericId = await numeric.getAttribute('id');
  const textualId = await textual.getAttribute('id');
  if (!numericId || !textualId) {
    throw new Error('Both Cascader search results must have an id');
  }
  expect(numericId).not.toBe(textualId);
  await expect(active).toHaveText('Numeric zero');
  await expect(editor).toHaveAttribute('aria-activedescendant', numericId);

  await editor.press('ArrowDown');
  await expect(active).toHaveText('Text zero');
  await expect(editor).toHaveAttribute('aria-activedescendant', textualId);
  await editor.press('ArrowUp');
  await editor.press('Enter');
  await textual.click();

  const tags = page.locator('[data-identity-tag="0"]');
  await expect(tags).toHaveText(['Numeric zeroRemove', 'Text zeroRemove']);
  await expect(numeric).toHaveAttribute('aria-checked', 'true');
  await expect(textual).toHaveAttribute('aria-checked', 'true');
  await tags.filter({ hasText: 'Numeric zero' }).getByRole('button', { name: 'Remove' }).click();

  await expect(tags).toHaveText(['Text zeroRemove']);
  await expect(popup).toHaveCount(0);
  await editor.click();

  await expect(numeric).toHaveAttribute('aria-checked', 'false');
  await expect(textual).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#identity-events')).toHaveText(JSON.stringify([
    ['search', 'zero'], ['open', true],
    ['change', [[0]], [['Numeric zero']]],
    ['change', [[0], ['0']], [['Numeric zero'], ['Text zero']]],
    ['open', false], ['change', [['0']], [['Text zero']]], ['open', true]
  ]));
});

test('Cascader selects the complete nested search path independently of the joined path', async ({ page }) => {
  const editor = await openFixture(page, 'separator');
  const popup = page.locator(menu);

  await editor.fill('Ridge');
  await editor.press('ArrowDown');
  await editor.press('ArrowDown');

  const nested = popup.getByRole('menuitemcheckbox', { name: 'North / Ridge', exact: true });
  await expect(nested.locator('..')).toHaveAttribute('data-cascader-active', 'true');
  await editor.press('Enter');

  await expect(page.locator('#identity-events')).toHaveText(JSON.stringify([
    ['search', 'Ridge'], ['open', true], ['change', [['north', 'ridge']], [['North', 'Ridge']]]
  ]));
  await expect(popup.getByRole('menuitemcheckbox', { name: 'Joined Ridge', exact: true }))
    .toHaveAttribute('aria-checked', 'false');
});

test('Cascader clears the loading indicator only for the resolved typed branch', async ({ page }) => {
  const editor = await openFixture(page, 'loading');
  const popup = page.locator(menu);
  const numeric = popup.getByRole('menuitemcheckbox', { name: 'Numeric branch', exact: true });
  const textual = popup.getByRole('menuitemcheckbox', { name: 'Text branch', exact: true });

  await editor.click();
  await numeric.click();
  await expect(numeric).toHaveAttribute('aria-busy', 'true');
  await expect(textual).not.toHaveAttribute('aria-busy', 'true');
  await textual.click();
  await expect(textual).toHaveAttribute('aria-busy', 'true');
  await page.getByRole('button', { name: 'Resolve numeric branch' }).dispatchEvent('click');

  await expect(numeric).not.toHaveAttribute('aria-busy', 'true');
  await expect(textual).toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('#identity-events')).toHaveText(JSON.stringify([
    ['open', true], ['load', 0], ['load', '0']
  ]));
});

test('Cascader hydrates both typed paths with the same popup nodes and DOM IDs', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-cascader-identity-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/cascader-path-identity.server.ts', import.meta.url);
    const { renderIdentityFixture } = await server.ssrLoadModule(fileURLToPath(fixture));
    const { body, head } = renderIdentityFixture('mixed');

    await page.goto('/cascader-path-identity.html?profile=mixed&hydrate');
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration', 'ready');
    await target.evaluate((node, html) => {
      document.head.insertAdjacentHTML('beforeend', html.head);
      node.innerHTML = html.body;
    }, { body, head });
    const numeric = page.locator('.ant-cascader-dropdown button[title="Numeric zero"]');
    const textual = page.locator('.ant-cascader-dropdown button[title="Text zero"]');
    const numericBefore = await numeric.elementHandle();
    const textualBefore = await textual.elementHandle();
    const numericId = await numeric.getAttribute('id');
    const textualId = await textual.getAttribute('id');
    if (!numericId || !textualId) {
      throw new Error('Both server-rendered Cascader options must have an id');
    }
    expect(numericId).not.toBe(textualId);
    const editor = target.getByRole('combobox', { name: 'Identity editor' });
    await editor.focus();

    await target.dispatchEvent('hydrate-identity');

    await expect(target).toHaveAttribute('data-hydration', 'complete');
    await expect(editor).toBeFocused();
    await expect(numeric).toBeVisible();
    await expect(textual).toBeVisible();
    await expect(numeric).toHaveAttribute('id', numericId);
    await expect(textual).toHaveAttribute('id', textualId);
    expect(await numeric.evaluate((node, before) => node === before, numericBefore)).toBe(true);
    expect(await textual.evaluate((node, before) => node === before, textualBefore)).toBe(true);

    await numeric.click();
    await expect(numeric).toHaveAttribute('aria-checked', 'false');
    await expect(textual).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#identity-events')).toHaveText(
      JSON.stringify([['change', [['0']], [['Text zero']]]])
    );
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
