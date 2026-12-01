import { expect, it } from 'vitest';
import reference from '../../reference/ant-design-tabs-direction-ssr-reference.json';
import { renderTabsDirection } from '../../browser/fixtures/tabs-direction.server';
import type { TabsDirectionProfile } from '../../browser/fixtures/TabsDirectionFixtures.svelte';

const tabsMarkup = /<div(?=[^>]*id="probe-tabs")[^>]*>/;

for (const { profile, html } of reference.cases) {
  it(`renders the ${profile.id} Tabs using ${profile.start} direction`, () => {
    const { body } = renderTabsDirection(profile as TabsDirectionProfile);
    const source = html.match(tabsMarkup)?.[0];
    const root = body.match(tabsMarkup)?.[0];
    const rtl = source?.includes('ant-tabs-rtl') ?? false;
    const side = profile.id === 'card' ? 'top' : 'right';

    expect(source).toContain(`ant-tabs-${side}`);
    expect(root).toContain(`ant-tabs-${side}`);
    expect(root).toContain(`dir="${rtl ? 'rtl' : 'ltr'}"`);
    expect(root?.includes('ant-tabs-rtl')).toBe(rtl);
    expect(root).toContain(`semantic-${profile.start}`);
    expect(root).not.toContain('direction=');
    expect(body).toContain(`probe-bar-${rtl} probe-position-${side}`);
  });
}
