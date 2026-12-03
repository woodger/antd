import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import reference from '../../reference/ant-design-picker-placeholder.json';
import Fixture from '../../browser/fixtures/PickerPlaceholderFixture.svelte';
import { pickerPlaceholderCases } from '../../browser/fixtures/picker-placeholder-cases';

for (const sample of pickerPlaceholderCases) {
  it(`renders the React placeholder attributes for ${sample.id}`, () => {
    const expected = reference.cases.find(candidate => candidate.id === sample.id);
    const { body } = render(Fixture, { props: { sample } });
    const placeholders = Array.from(body.matchAll(/<input\b[^>]*>/g), ([input]) => (
      input.match(/\splaceholder="([^"]*)"/)?.[1] ?? null
    ));

    expect(placeholders).toEqual(expected?.initial);
  });
}
