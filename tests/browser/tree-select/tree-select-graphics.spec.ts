import reference from '../../reference/ant-design-tree-select-graphics-reference.json' with { type: 'json' };
import { test, expect } from '../test';
import { readTreeSelectGraphics } from './tree-select-graphics-driver';

test.use({ viewport: reference.reference.viewport, locale: reference.reference.locale });

for (const source of reference.cases) {
  test('TreeSelect computes row graphics for ' + source.profile, async ({ page }) => {
    await page.goto('/?fixture=tree-select-graphics&profile=' + source.profile);
    await expect.poll(() => page.evaluate(readTreeSelectGraphics)).toEqual(source.rows);

    const updated = source.updated;
    if (updated) {
      const input = page.getByRole('combobox');
      const branch = page.locator('[data-graphics-row="a"] [data-ant-tree-switcher]');
      const editor = await input.elementHandle();
      const switcher = await branch.elementHandle();
      await input.fill(updated.draft);
      await page.getByRole('button', { name: 'Update renderer' }).dispatchEvent('click');

      await expect.poll(() => page.evaluate(readTreeSelectGraphics)).toEqual(updated.rows);
      await expect(input).toBeFocused();
      await expect(input).toHaveValue(updated.draft);
      expect(await input.evaluate((node, prior) => node === prior, editor)).toBe(updated.editorRetained);
      expect(await branch.evaluate((node, prior) => node === prior, switcher))
        .toBe(updated.switcherRetained);
    }

    const lazy = source.lazy;
    if (lazy) {
      await page.locator('[data-graphics-row="wait"] [data-ant-tree-switcher]').click();
      await expect.poll(() => page.evaluate(readTreeSelectGraphics)).toEqual(lazy.waiting);

      await page.getByRole('button', { name: 'Resolve branch' }).dispatchEvent('click');

      await expect.poll(() => page.evaluate(readTreeSelectGraphics)).toEqual(lazy.loaded);
      // React repeats the loader for the same pending branch. The native owner coalesces it.
      const [expand, load, duplicateLoad, loaded, duplicateLoaded] = lazy.events;
      expect(duplicateLoad).toEqual(load);
      expect(duplicateLoaded).toEqual(loaded);
      await expect(page.locator('[data-graphics-events]')).toHaveText(
        JSON.stringify([expand, load, loaded])
      );
    }
  });
}
