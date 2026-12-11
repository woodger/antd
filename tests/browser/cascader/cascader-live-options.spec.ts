import registry from '../../porting-registry';
import reference from '../../reference/ant-design-cascader-live-options-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import { cascaderLiveCases, observeCascaderLiveOptions, type CascaderLiveCase,
  type CascaderLiveProfile } from './cascader-live-options-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });
type Frame = Awaited<ReturnType<typeof observeCascaderLiveOptions>>[number];
const captured: Record<CascaderLiveProfile, readonly Frame[]> = reference.cases;
const scenarios: Record<CascaderLiveProfile, CascaderLiveCase> = cascaderLiveCases;

for (const [profile, settings] of Object.entries(scenarios)) {
  test(`Cascader follows live options for ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/cascader-live-options.client.ts' });
    if (settings.steps.some(step => step === 'press-disabled' || step === 'double-click-disabled')) {
      await expect(page.getByRole('menuitemcheckbox', { name: 'Locked', exact: true })).toBeDisabled();
    }

    const observed = await observeCascaderLiveOptions(page, settings);
    const expected = captured[profile as CascaderLiveProfile];

    // Svelte exposes the deepest highlighted row as an accessible target in its native editor.
    expect(observed).toEqual(expected.map(frame => ({
      ...frame,
      aria: { present: frame.active.length > 0, label: frame.active.at(-1) ?? null }
    })));
  });
}
