import registry from '../../porting-registry';
import reference from '../../reference/ant-design-tree-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeTreeIcons, renameTreeIcons, treeIconProfiles } from './tree-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

type IconFrame = (typeof reference.directions)['ltr']['initial' | 'moved'];

/** Preserves inferred file icons and the single request per pending branch in Svelte. */
function nativeFrame(source: IconFrame) {
  const file = source.directory.find(icon => icon.name === 'file');
  if (!file) {
    throw new Error('Missing the DirectoryTree file glyph in the source sample');
  }

  return { ...source, inferred: [file], requests: '["tree","choice"]' };
}

for (const profile of treeIconProfiles) {
  test(`Tree glyphs follow the ${profile.id} namespace through two pending loads`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: treeIconProfiles
    });
    await page.goto(`/?fixture=tree-icon-prefix&profile=${profile.id}`);

    const source = reference.directions[profile.direction];
    const result = await observeTreeIcons(page, profile.tree, 'ant-tree');

    expect(result).toEqual({ ...source, initial: nativeFrame(source.initial), moved: nativeFrame(source.moved) });
  });
}

test('the local TreeSelect adapter retains its caret rules with punctuation in the icon prefix',
  async ({ page }) => {
    await page.goto('/?fixture=tree-icon-prefix&profile=local&local-select');
    await page.getByRole('combobox', { name: 'Icon choices', exact: true }).click();
    await renameTreeIcons(page, 'glyph.alt');
    const tree = page.locator('#tree-icon-portal').getByRole('tree');
    const caret = tree.locator('.ant-tree-switcher_close .ant-tree-switcher-icon svg').first();

    await expect(caret.locator('..')).toHaveClass(/\bglyph\.alt-caret-down\b/);
    await expect(caret.locator('..')).toHaveCSS('font-size', '10px');
    await expect(caret).toHaveCSS('transform', 'matrix(0, -1, 1, 0, 0, 0)');
  });

test('Tree keeps one slow spinner with prebuilt styles under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?fixture=tree-icon-prefix&zero-runtime');
  const pending = page.locator('#tree-icon-loading');
  await pending.locator('button[aria-expanded="false"]').click();
  const spinner = pending.locator('.ant-tree-switcher-loading-icon');

  await expect(spinner).toHaveClass(/\bglyph-spin\b/);
  await expect(spinner).toHaveCSS('animation-duration', '2s');
  await expect(spinner.locator('svg')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);
});
