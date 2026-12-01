import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/PickerFieldFormatFixture.svelte';
import reference from '../../reference/ant-design-picker-field-format-reference.json';

/** Reads size, native editability, and the controlled value from server markup. */
function serializedFields(markup: string) {
  return Array.from(markup.matchAll(/<input\b[^>]*>/g), ([element]) => ({
    size: element.match(/\ssize="([^"]+)"/)?.[1] ?? null,
    readOnly: /\sreadonly(?:[\s=>])/.test(element),
    text: element.match(/\svalue="([^"]*)"/)?.[1]
  }));
}

for (const { profile, server } of reference.samples) {
  it(`renders the source field format and attributes for ${profile.id}`, () => {
    const { body } = render(Fixture, { props: { profile } });
    expect(serializedFields(body)).toEqual(server);
    expect(body).toContain('id="format-events">[]</output>');
  });
}
