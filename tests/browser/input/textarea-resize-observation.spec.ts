import registry from '../../porting-registry';
import reference from '../../reference/ant-design-textarea-resize-observation-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeTextAreaResize, resizeObservationProfiles } from './textarea-resize-observation-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

for (const profile of resizeObservationProfiles) {
  test(`TextArea reports observed layout changes with ${profile} sizing`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256,
      repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/textarea-resize-observation.client.ts' });

    expect(await observeTextAreaResize(page)).toEqual(reference.profiles[profile]);
  });
}
