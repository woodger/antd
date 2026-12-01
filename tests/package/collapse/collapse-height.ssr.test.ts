import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/CollapseHeightFixture.svelte';
import reference from '../../reference/ant-design-collapse-height-reference.json';

for (const { profile, html } of reference.ssr) {
  it(`renders Collapse ${profile.name} without an initial motion phase`, () => {
    const { body } = render(Fixture, { props: { profile } });

    expect(body.includes('id="probe-draft"')).toBe(html.includes('id="probe-draft"'));
    expect(body.includes('aria-expanded="true"')).toBe(html.includes('aria-expanded="true"'));
    expect(body).toContain('data-collapse-panel="panel"');
    expect(body).not.toContain('-motion-collapse');
    expect(body).not.toContain('data-collapse-motion');
  });
}
