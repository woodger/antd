import source from '../../reference/ant-design-masonry-content.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeMasonryContent } from './masonry-content-driver';

test('Masonry remeasures composed cells and preserves the focused draft', async ({ page }) => {
  await page.goto('/select-components-hydration.html');
  await page.addScriptTag({ type: 'module', url: '/masonry-content.client.ts' });

  const observed = await observeMasonryContent(page);

  const { initial, updated, resized, layouts, draft } = source;
  expect(observed).toEqual({ initial, updated, resized, layouts, draft });
});
