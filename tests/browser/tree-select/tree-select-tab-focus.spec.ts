import registry from '../../porting-registry';
import reference from '../../reference/ant-design-tree-select-tab-focus-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  observeTreeSelectTabFocus, tabFocusCases, type TreeSelectTabCase, type TreeSelectTabProfile
} from './tree-select-tab-focus-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

const cases: Record<string, TreeSelectTabCase> = tabFocusCases;
for (const [profile, settings] of Object.entries(cases)) {
  test(`TreeSelect follows focus and search on ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });

    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/tree-select-tab-focus.client.ts' });

    const frames = await observeTreeSelectTabFocus(page, settings);

    const sample = reference.cases[profile as TreeSelectTabProfile];
    if (settings.gesture === 'blur') {
      const [ready, blurred] = sample;
      // The default editor delivers native blur before verifying that the field remains attached.
      expect(frames).toEqual([ready, { ...blurred, events: [['blur'], ['search', ''], ['open', false]] }]);
    }
    else {
      expect(frames).toEqual(sample);
    }

    const final = frames.at(-1);
    if (final?.focus === 'tree-tab-editor' && final.open === 'true' && final.active) {
      const active = await page.locator('#tree-tab-editor').evaluate(editor => {
        const activeId = editor.getAttribute('aria-activedescendant');
        return activeId && editor.ownerDocument.getElementById(activeId)?.textContent?.trim();
      });
      expect(active).toBe(final.active);
    }
  });
}
