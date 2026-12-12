import registry from '../../porting-registry';
import reference from '../../reference/ant-design-select-tab-focus-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeTabFocus, tabCases, type SelectTabCase, type SelectTabProfile }
  from './select-tab-focus-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

const cases: Record<string, SelectTabCase> = tabCases;
for (const [profile, settings] of Object.entries(cases)) {
  test(`Select handles Tab with ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });

    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/select-tab-focus.client.ts' });

    const frames = await observeTabFocus(page, settings);
    const sample = reference.cases[profile as SelectTabProfile];

    if (profile === 'multiple' || profile === 'tags') {
      // React toggles the same row on each Tab. Svelte lets both presses advance focus.
      const [ready, selected, deselected] = sample;
      const value = profile === 'multiple' ? 0 : 'alpha';
      const first = [
        ['input', false, false], ['change', [value]],
        ['select', value, ready.active], ['root', false, true]
      ];
      const second = [
        ['input', false, false], ['change', []],
        ['deselect', value, ready.active], ['root', false, true]
      ];
      expect(selected).toEqual({ ...ready, events: first });
      expect(deselected).toEqual({ ...ready, events: [...first, ...second] });

      const exit = reference.cases['multiple-no-active'][1];
      expect(frames).toEqual([ready, exit, { ...exit, focus: 'next' }]);
      return;
    }

    expect(frames).toEqual(sample);
    if (profile === 'first' || profile === 'backwards') {
      await expect(page.locator('#editor')).toHaveValue('Zero');
    }
    if (profile === 'filtered' || profile === 'skip-disabled') {
      await expect(page.locator('#editor')).toHaveValue('Beta');
    }
  });
}
