import { expect, test } from '../test';
import reference from '../fixtures/ant-design-popup-content-cache-reference.json' with { type: 'json' };
import registry from '../../porting-registry';
import { observePopupContentCache, popupCacheCases } from './popup-content-cache-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const profile of popupCacheCases) {
  test(`matches Ant Design popup retention and refresh for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/popup-content-cache.client.ts' });

    const source = reference.cases[profile.id];
    const expected = profile.body === 'overlay' ? source.map(frame => {
      // Switching to a different native Snippet mounts its own editor.
      if (frame.content?.value !== 'second') return frame;
      return { ...frame, content: { ...frame.content, key: 2, draft: 'Initial draft' } };
    }) : source;
    expect(await observePopupContentCache(page, profile)).toEqual(expected);
  });
}
