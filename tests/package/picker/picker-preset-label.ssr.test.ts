import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/PickerPresetLabelFixtures.svelte';
import reference from '../../browser/fixtures/ant-design-picker-preset-label-reference.json'
  with { type: 'json' };

it.each(reference.settings.profiles)('renders structured presets in %s without lazy reads', profile => {
  const { body } = render(Fixture, { props: { profile } });

  expect(body).toContain('data-picker-presets');
  expect(body).toMatch(/<strong data-probe-preset[^>]*>release<\/strong>/);
  expect(body).toContain('<output id="probe-calls">0</output>');
});
