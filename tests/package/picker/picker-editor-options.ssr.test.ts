import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/PickerEditorOptionsFixture.svelte';
import reference from '../../reference/ant-design-picker-editor-options-reference.json';

/** Reads the picker editor attributes that are present before hydration. */
function readEditors(body: string) {
  return Array.from(body.matchAll(/<(input|textarea)\b[^>]*>/g), ([element, tag]) => ({
    tag,
    disabled: /\sdisabled(?:[\s=>])/.test(element),
    tabIndex: element.match(/\stabindex="([^"]+)"/)?.[1] ?? null,
    autoComplete: element.match(/\sautocomplete="([^"]+)"/)?.[1] ?? null,
    autoFocus: /\sautofocus(?:[\s=>])/.test(element)
  }));
}

for (const sample of reference.samples) {
  it(`renders the editor options on the server for ${sample.profile.id}`, () => {
    const { body } = render(Fixture, { props: { profile: sample.profile } });
    const editors = sample.profile.multiple
      ? sample.server.map(editor => ({ ...editor, autoComplete: 'off' }))
      : sample.server;

    expect(readEditors(body)).toEqual(editors);
    expect(body).toContain('id="events">[]</output>');
  });
}
