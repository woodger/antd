import { expect, it } from 'vitest';
import type { PickerAuthoredFocusProfile } from '../../browser/fixtures/PickerAuthoredFocusFixture.svelte';
import { renderPickerAuthoredFocus } from '../../browser/fixtures/picker-authored-focus.server';
import reference from '../../reference/ant-design-picker-authored-focus-reference.json';

for (const source of reference.ssr) {
  it(`renders closed ${source.id} without evaluating panel widgets or callbacks`, () => {
    const sample = reference.samples.find(row => row.profile.id === source.id);
    if (!sample) throw new Error('Missing picker focus profile');

    const { body } = renderPickerAuthoredFocus(sample.profile as PickerAuthoredFocusProfile);

    expect(body.match(/id="probe-(?:start|end)"/g)).toHaveLength(source.editors);
    expect(body.match(/data-probe-widgets=/g) ?? []).toHaveLength(source.panels);
    expect(body).toContain(`id="probe-events">${JSON.stringify(source.events)}</output>`);
  });
}

it('renders the requested open panel and its authored labels on the server', () => {
  const { body } = renderPickerAuthoredFocus({
    id: 'open-range', kind: 'range', defaultOpen: true, panel: 'wrap', footer: true
  });

  expect(body).toContain('id="probe-panel-button"');
  expect(body).toContain('for="probe-footer-input"');
  expect(body).toContain('id="probe-events">[]</output>');
});
